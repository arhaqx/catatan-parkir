import { API_BASE_URL, baseURL } from '../api';
import { computeClientImageDHash, computeHammingDistance } from './imageHash';

export function photoUrl(path, thumbnail = false) {
  if (!path || path === '-') return '';
  let src = path;
  if (!/^https?:\/\//i.test(path)) {
    const relative = '/' + path.replace(/^\/+/, '');
    const root =
      relative.startsWith('/uploads/') && !import.meta.env.VITE_SERVER_URL ? API_BASE_URL : baseURL;
    src = root.replace(/\/$/, '') + relative;
  }
  return thumbnail && src.includes('res.cloudinary.com/')
    ? src.replace('/upload/', '/upload/w_500,q_auto,f_auto/')
    : src;
}

// Older reports may have photos but no stored fingerprint. Compare them with
// earlier uploads without overriding a completed server check.
export async function verifyReportPhotos(reports, signal) {
  const photos = reports.filter((r) => photoUrl(r.photo_path));
  const finalStatus = (r) => r.image_hash && ['valid', 'duplicate'].includes(r.photo_status);
  if (photos.every(finalStatus)) return reports;
  const hashes = new Map();
  await Promise.all(
    photos.map(async (r) => {
      const hash = r.image_hash || (await computeClientImageDHash(photoUrl(r.photo_path)));
      if (hash) hashes.set(r.id, hash);
    })
  );
  if (signal.aborted) return reports;
  const ordered = photos.sort((a, b) => a.id - b.id);
  const previous = [];
  const updates = new Map();
  for (const r of ordered) {
    const hash = hashes.get(r.id);
    if (!hash) continue;
    if (!finalStatus(r) && r.photo_status !== 'duplicate') {
      const match = previous.find((item) => computeHammingDistance(hash, item.hash) <= 6);
      if (match)
        updates.set(r.id, {
          photo_status: 'duplicate',
          duplicate_with_id: match.id,
          duplicate_date: match.date
        });
    }
    previous.push({ hash, id: r.id, date: r.date });
  }
  return updates.size
    ? reports.map((r) => (updates.has(r.id) ? { ...r, ...updates.get(r.id) } : r))
    : reports;
}
