/**
 * Modul Verifikasi Keaslian Foto Laporan Parkir (Perceptual Hashing)
 * Menggunakan algoritma dHash (Difference Hash) 64-bit untuk mendeteksi
 * apakah foto yang diunggah identik/mirip dengan foto laporan sebelumnya.
 */

const sharp = require('sharp');
const { promisify } = require('node:util');
const { readFile } = require('node:fs/promises');
const { pathForManagedPhoto } = require('./localPhotos');
const { DHASH_SIMILARITY_THRESHOLD } = require('../constants/parkingConfig');

/**
 * Menghitung dHash (difference hash) 64-bit dari buffer gambar.
 * 1. Resize ke 9x8 grayscale (72 pixel)
 * 2. Bandingkan pixel horizontal berdekatan (8 per baris x 8 baris = 64 bit)
 * @param {Buffer} buffer 
 * @returns {Promise<string|null>} 64-character binary string ('0' dan '1')
 */
async function calculateDHash(buffer) {
    if (!buffer || !Buffer.isBuffer(buffer)) return null;
    try {
        const raw = await sharp(buffer)
            .resize(9, 8, { fit: 'fill' })
            .grayscale()
            .raw()
            .toBuffer();

        let hash = '';
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const left = raw[row * 9 + col];
                const right = raw[row * 9 + col + 1];
                hash += left > right ? '1' : '0';
            }
        }
        return hash;
    } catch (err) {
        console.error('Error calculating dHash:', err.message);
        return null;
    }
}

/**
 * Menghitung Hamming Distance antara 2 hash 64-bit.
 * Jarak 0-6 mengindikasikan kemiripan > 90% (foto yang sama / daur ulang).
 * @param {string} hashA 
 * @param {string} hashB 
 * @returns {number} Jumlah bit yang berbeda (0 - 64)
 */
function hammingDistance(hashA, hashB) {
    if (!hashA || !hashB || hashA.length !== hashB.length) return 64;
    let dist = 0;
    for (let i = 0; i < hashA.length; i++) {
        if (hashA[i] !== hashB[i]) dist++;
    }
    return dist;
}

// Database reads and writes for successive uploads must see the preceding hash.
let verification = Promise.resolve();

function processPhotoAuthenticity(reportId, imageBuffer, db) {
    if (!reportId || !imageBuffer || !db) return Promise.resolve();
    const run = promisify(db.run.bind(db));
    const all = promisify(db.all.bind(db));

    verification = verification.then(async () => {
        const hash = await calculateDHash(imageBuffer);
        if (!hash) {
            await run("UPDATE reports SET photo_status = 'unverified' WHERE id = ?", [reportId]);
            return;
        }
        const earlier = await all(
            "SELECT id, date, image_hash FROM reports WHERE id < ? AND image_hash IS NOT NULL ORDER BY id",
            [reportId]
        );
        let match = null;
        let closest = DHASH_SIMILARITY_THRESHOLD + 1;
        for (const row of earlier) {
            const distance = hammingDistance(hash, row.image_hash);
            if (distance < closest) {
                closest = distance;
                match = row;
            }
        }
        await run(
            'UPDATE reports SET image_hash = ?, photo_status = ?, duplicate_with_id = ?, duplicate_date = ? WHERE id = ?',
            [hash, match ? 'duplicate' : 'valid', match?.id ?? null, match?.date ?? null, reportId]
        );
    }).catch(async error => {
        console.error('Gagal membandingkan foto:', error);
        await run("UPDATE reports SET photo_status = 'unverified' WHERE id = ?", [reportId]).catch(console.error);
    });
    return verification;
}

async function backfillOldPhotos(db) {
    const all = promisify(db.all.bind(db));
    const rows = await all(`SELECT id, photo_path FROM reports
        WHERE (image_hash IS NULL OR image_hash = '') AND photo_path IS NOT NULL AND photo_path NOT IN ('', '-')
        ORDER BY id LIMIT 20`);
    for (const row of rows) {
        try {
            const file = pathForManagedPhoto(row.photo_path);
            let buffer;
            if (file) {
                buffer = await readFile(file);
            } else if (/^https?:\/\//i.test(row.photo_path)) {
                const response = await fetch(row.photo_path, { signal: AbortSignal.timeout(10000) });
                if (!response.ok) continue;
                buffer = Buffer.from(await response.arrayBuffer());
            } else {
                continue;
            }
            await processPhotoAuthenticity(row.id, buffer, db);
        } catch {
            // Unavailable evidence can be retried at the next startup.
        }
    }
}

module.exports = { calculateDHash, hammingDistance, processPhotoAuthenticity, backfillOldPhotos };
