/**
 * Route Handlers untuk Entitas Laporan Parkir
 * REST API CRUD & Export Services
 */
const express = require('express');
const router = express.Router();
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const streamifier = require('streamifier');
const { randomUUID } = require('node:crypto');
const { promisify } = require('node:util');
const { mkdir, unlink, writeFile } = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const db = require('../database');
const exceljs = require('exceljs');
const { format, subDays, getDay } = require('date-fns');
const { id } = require('date-fns/locale');
const { getHolidayInfo } = require('../utils/indonesiaHolidays');
const { processPhotoAuthenticity, backfillOldPhotos } = require('../utils/photoVerification');
const PARKING_CONFIG = require('../constants/parkingConfig');
const { validateReportPayload } = require('../utils/validators');
const { uploadDir, pathForManagedPhoto } = require('../utils/localPhotos');
const getRow = promisify(db.get.bind(db));

// Jalankan backfill hash untuk foto lama saat modul dimuat
db.ready.then(() => backfillOldPhotos(db)).catch(error => console.error('Gagal menyiapkan database:', error));
router.use((req, res, next) => db.ready.then(() => next(), next));

// Konfigurasi Cloudinary dari file .env
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// Gunakan Memory Storage (Foto disimpan di RAM sementara sebelum dikirim langsung ke Cloudinary)
const storage = multer.memoryStorage();
const upload = multer({ 
    storage: storage,
    limits: { fileSize: PARKING_CONFIG.MAX_PHOTO_SIZE_BYTES } // Batas 10MB per foto
});

// Helper function untuk upload buffer ke Cloudinary
const uploadToCloudinary = (fileBuffer) => {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: 'catatan_parkir',
                resource_type: 'image',
                transformation: [
                    { quality: 'auto', fetch_format: 'auto' } // Optimasi otomatis dari Cloudinary
                ]
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }
                resolve(result);
            }
        );
        streamifier.createReadStream(fileBuffer).pipe(uploadStream);
    });
};

// POST /api/reports - Simpan laporan dengan catatan dan foto lapangan
router.post('/', upload.single('photo'), async (req, res) => {
    const payload = validateReportPayload(req.body);
    if (!payload.isValid) return res.status(400).json({ error: payload.error });
    const photo = req.file?.buffer;
    if (!photo?.length) return res.status(400).json({ error: 'Tambahkan foto lapangan.' });

    const { date, total_motorcycles: motorcycles, notes, officer_name: assignedOfficer } = payload.sanitized;
    const total_revenue = motorcycles * PARKING_CONFIG.RATE_PER_MOTORCYCLE;
    let photo_path;
    let localFile;

    try {
        if (process.env.CLOUDINARY_CLOUD_NAME) {
            const cloudResult = await uploadToCloudinary(photo);
            if (!cloudResult?.secure_url) throw new Error('Cloudinary tidak mengembalikan tautan foto.');
            photo_path = cloudResult.secure_url;
        } else {
            let image;
            try {
                image = await sharp(photo).rotate().webp({ quality: 82 }).toBuffer();
            } catch {
                return res.status(400).json({ error: 'Foto tidak dapat dibaca. Pilih foto JPG, PNG, atau WebP.' });
            }
            const filename = randomUUID() + '.webp';
            await mkdir(uploadDir, { recursive: true });
            localFile = path.join(uploadDir, filename);
            await writeFile(localFile, image, { flag: 'wx' });
            photo_path = '/uploads/' + filename;
        }
    } catch (uploadError) {
        console.error('Gagal menyimpan foto:', uploadError);
        return res.status(503).json({ error: 'Foto belum tersimpan. Coba kirim laporan lagi.' });
    }

    const initial_photo_status = 'pending';
    const sql = `INSERT INTO reports (date, total_motorcycles, total_revenue, notes, photo_path, officer_name, photo_status) VALUES (?, ?, ?, ?, ?, ?, ?)`;
    const params = [date, motorcycles, total_revenue, notes, photo_path, assignedOfficer, initial_photo_status];

    db.run(sql, params, function(err) {
        if (err) {
            if (localFile) unlink(localFile).catch(console.error);
            console.error('Error inserting report:', err);
            return res.status(500).json({ error: 'Gagal menyimpan laporan ke database' });
        }
        const newReportId = this.lastID;
        res.status(201).json({
            id: newReportId,
            date,
            total_motorcycles: motorcycles,
            total_revenue,
            notes,
            photo_path,
            officer_name: assignedOfficer,
            photo_status: initial_photo_status
        });

        // Jalankan verifikasi keaslian foto secara asinkron di latar belakang
        processPhotoAuthenticity(newReportId, photo, db);
    });
});

// GET /api/reports - Get reports with optional date range filter
router.get('/', (req, res) => {
    const { startDate, endDate } = req.query;
    
    let sql = `SELECT * FROM reports`;
    let params = [];

    if (startDate && endDate) {
        sql += ` WHERE date BETWEEN ? AND ?`;
        params.push(startDate, endDate);
    } else if (startDate) {
        sql += ` WHERE date >= ?`;
        params.push(startDate);
    } else if (endDate) {
        sql += ` WHERE date <= ?`;
        params.push(endDate);
    }

    sql += ` ORDER BY date DESC, id DESC`;

    db.all(sql, params, (err, rows) => {
        if (err) {
            console.error('Error fetching reports:', err);
            return res.status(500).json({ error: 'Failed to fetch reports' });
        }
        res.json(rows);
    });
});

// GET /api/reports/summary - Get aggregate statistics and metrics
router.get('/summary', (req, res) => {
    const { startDate, endDate } = req.query;
    
    let whereClause = '';
    let params = [];

    if (startDate && endDate) {
        whereClause = ` WHERE date BETWEEN ? AND ?`;
        params.push(startDate, endDate);
    } else if (startDate) {
        whereClause = ` WHERE date >= ?`;
        params.push(startDate);
    } else if (endDate) {
        whereClause = ` WHERE date <= ?`;
        params.push(endDate);
    }

    const sql = `
        SELECT 
            COUNT(*) AS total_reports,
            COALESCE(SUM(total_motorcycles), 0) AS total_motorcycles,
            COALESCE(SUM(total_revenue), 0) AS total_revenue,
            COALESCE(ROUND(AVG(total_motorcycles), 1), 0) AS avg_motorcycles,
            COALESCE(MAX(total_motorcycles), 0) AS max_motorcycles,
            COALESCE(MIN(total_motorcycles), 0) AS min_motorcycles,
            COALESCE(SUM(CASE WHEN total_motorcycles > 90 THEN 1 ELSE 0 END), 0) AS overload_count,
            COALESCE(SUM(CASE WHEN photo_status = 'valid' THEN 1 ELSE 0 END), 0) AS valid_photos,
            COALESCE(SUM(CASE WHEN photo_status = 'duplicate' THEN 1 ELSE 0 END), 0) AS duplicate_photos,
            COALESCE(SUM(CASE WHEN photo_status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_photos,
            COALESCE(SUM(CASE WHEN photo_path IS NULL OR photo_path = '' THEN 1 ELSE 0 END), 0) AS no_photos
        FROM reports
        ${whereClause}
    `;

    db.get(sql, params, (err, row) => {
        if (err) {
            console.error('Error fetching reports summary:', err);
            return res.status(500).json({ error: 'Failed to fetch reports summary' });
        }
        res.json({
            total_reports: row.total_reports,
            total_motorcycles: row.total_motorcycles,
            total_revenue: row.total_revenue,
            avg_motorcycles: row.avg_motorcycles,
            max_motorcycles: row.max_motorcycles,
            min_motorcycles: row.min_motorcycles,
            overload_count: row.overload_count,
            standard_capacity: PARKING_CONFIG.STANDARD_CAPACITY,
            parking_rate: PARKING_CONFIG.RATE_PER_MOTORCYCLE,
            photo_stats: {
                valid: row.valid_photos,
                duplicate: row.duplicate_photos,
                pending: row.pending_photos,
                no_photo: row.no_photos
            },
            filter: {
                startDate: startDate || null,
                endDate: endDate || null
            }
        });
    });
});

// DELETE /api/reports/:id - Delete a report entry
router.delete('/:id', async (req, res) => {
    if (req.get('X-Admin-Pin') !== (process.env.ADMIN_PIN || '1312')) {
        return res.status(403).json({ error: 'PIN admin salah. Periksa PIN lalu coba lagi.' });
    }
    const { id } = req.params;
    const deleted = await getRow('DELETE FROM reports WHERE id = ? RETURNING photo_path', [id]);
    if (!deleted) return res.status(404).json({ error: 'Laporan sudah tidak tersedia.' });
    const file = pathForManagedPhoto(deleted.photo_path);
    if (file) {
        const other = await getRow('SELECT id FROM reports WHERE photo_path = ? LIMIT 1', [deleted.photo_path]);
        if (!other) await unlink(file).catch(error => {
            if (error.code !== 'ENOENT') console.error('Gagal membersihkan foto lokal:', error);
        });
    }
    res.json({ success: true, deletedId: id });
});

// POST /api/reports/seed - Seed sample data for quick testing/demo
router.post('/seed', (req, res) => {
    const sampleCounts = [65, 78, 85, 92, 70, 88, 95];
    const notesList = [
        'Kondisi lapangan lancar tertib',
        'Shift pagi padat, parkir tertata rapi',
        'Cuaca hujan gerimis saat sore',
        'Area parkir utara hampir penuh',
        'Pemeriksaan helm dan kunci ganda aman',
        'Hari libur parsial, operasional normal',
        'Kondisi optimal 95 unit'
    ];

    const today = new Date();
    const values = sampleCounts.map(() => "(?, ?, ?, ?, 'Ucup', 'no_photo')").join(', ');
    const params = sampleCounts.flatMap((count, index) => [
        format(subDays(today, 6 - index), 'yyyy-MM-dd'), count,
        count * PARKING_CONFIG.RATE_PER_MOTORCYCLE, notesList[index]
    ]);
    db.run('INSERT INTO reports (date, total_motorcycles, total_revenue, notes, officer_name, photo_status) VALUES ' + values, params, function(err) {
        if (err) return res.status(500).json({ error: 'Data contoh belum tersimpan.' });
        res.json({ message: this.changes + ' laporan contoh ditambahkan.' });
    });
});

// GET /api/reports/export - Export reports to Excel
router.get('/export', async (req, res) => {
    const { startDate, endDate } = req.query;
    
    let sql = `SELECT * FROM reports`;
    let params = [];

    if (startDate && endDate) {
        sql += ` WHERE date BETWEEN ? AND ?`;
        params.push(startDate, endDate);
    } else if (startDate) {
        sql += ` WHERE date >= ?`;
        params.push(startDate);
    } else if (endDate) {
        sql += ` WHERE date <= ?`;
        params.push(endDate);
    }

    sql += ` ORDER BY date DESC, id DESC`;

    db.all(sql, params, async (err, rows) => {
        if (err) {
            console.error('Error fetching reports for export:', err);
            return res.status(500).json({ error: 'Failed to fetch reports for export' });
        }

        const workbook = new exceljs.Workbook();
        const worksheet = workbook.addWorksheet('Laporan Parkir');

        // Style the headers
        worksheet.columns = [
            { header: 'No', key: 'no', width: 8 },
            { header: 'ID', key: 'id', width: 10 },
            { header: 'Tanggal', key: 'date', width: 24 },
            { header: 'Jadwal Shift', key: 'shift_type', width: 18 },
            { header: 'Penanggung Jawab', key: 'officer_name', width: 20 },
            { header: 'Total Motor', key: 'total_motorcycles', width: 16 },
            { header: 'Status Kapasitas', key: 'status_capacity', width: 22 },
            { header: 'Tarif/Unit', key: 'rate', width: 14 },
            { header: 'Total Pemasukan (Rp)', key: 'total_revenue', width: 22 },
            { header: 'Catatan Lapangan', key: 'notes', width: 35 },
            { header: 'Link Bukti Foto', key: 'photo_path', width: 45 },
            { header: 'Keaslian Foto', key: 'photo_authenticity', width: 28 },
            { header: 'Waktu Input', key: 'created_at', width: 22 },
        ];

        worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        worksheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF285B42' }
        };

        rows.forEach((row, idx) => {
            const count = row.total_motorcycles || 0;
            const standardCap = PARKING_CONFIG.STANDARD_CAPACITY;
            const isOver = count > standardCap;
            const extra = Math.max(0, count - standardCap);
            const statusStr = isOver ? `Di atas standar (+${extra} motor)` : `Normal (${Math.round((count / standardCap) * 100)}%)`;

            let shiftLabel = 'Shift reguler';
            let formattedDate = row.date;
            try {
                const d = new Date(row.date + 'T00:00:00');
                const dayNum = getDay(d);
                const holiday = getHolidayInfo(row.date);

                if (holiday) {
                    shiftLabel = (holiday.isJointLeave || holiday.type === 'joint_leave' ? 'Cuti bersama · ' : 'Libur nasional · ') + holiday.name;
                } else if (dayNum === 6) {
                    shiftLabel = 'Lembur Sabtu';
                } else if (dayNum === 0) {
                    shiftLabel = 'Libur Minggu';
                }
                formattedDate = format(d, 'EEEE, dd/MM/yyyy', { locale: id });
            } catch (err) {
                // fallback
            }

            let authStr = row.photo_path && row.photo_path !== '-' ? 'Belum terverifikasi' : 'Tanpa foto';
            if (row.photo_status === 'valid') {
                authStr = 'Tidak ada kemiripan terdeteksi';
            } else if (row.photo_status === 'duplicate') {
                authStr = `Mirip laporan #${row.duplicate_with_id || '-'} · ${row.duplicate_date || '-'}`;
            } else if (row.photo_status === 'pending') {
                authStr = 'Sedang diperiksa';
            }

            let photoLink = row.photo_path;
            if (pathForManagedPhoto(photoLink)) {
                photoLink = new URL('/api' + photoLink, req.protocol + '://' + req.get('host')).href;
            }
            worksheet.addRow({
                no: idx + 1,
                id: row.id,
                date: formattedDate,
                shift_type: shiftLabel,
                officer_name: row.officer_name || 'Ucup',
                total_motorcycles: count,
                status_capacity: statusStr,
                rate: PARKING_CONFIG.RATE_PER_MOTORCYCLE,
                total_revenue: row.total_revenue,
                notes: row.notes || '-',
                photo_path: /^https?:\/\//i.test(photoLink) ? { text: 'Buka foto', hyperlink: photoLink } : photoLink || '-',
                photo_authenticity: authStr,
                created_at: row.created_at
            });
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=Laporan_Parkir_${format(new Date(), 'yyyyMMdd_HHmmss')}.xlsx`);

        await workbook.xlsx.write(res);
        res.end();
    });
});

// Register the detail route after named routes such as /export and /summary.
router.get('/:id', (req, res) => {
    db.get('SELECT * FROM reports WHERE id = ?', [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: 'Gagal memuat detail laporan.' });
        if (!row) return res.status(404).json({ error: 'Laporan tidak ditemukan.' });
        res.json(row);
    });
});

router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: 'Ukuran foto maksimal 10 MB.' });
    }
    next(error);
});

module.exports = router;
