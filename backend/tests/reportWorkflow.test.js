const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const sharp = require('sharp');
const ExcelJS = require('exceljs');
const sqlite3 = require('sqlite3');
const { promisify } = require('node:util');

let server, db, base, image, uploads, fixture;
const pin = '2405';

before(async () => {
  fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'parkir-test-'));
  uploads = path.join(fixture, 'uploads');
  await fs.mkdir(uploads);
  process.env.UPLOAD_DIR = uploads;
  process.env.DATABASE_PATH = path.join(fixture, 'legacy.sqlite');
  process.env.CLOUDINARY_CLOUD_NAME = '';
  process.env.ADMIN_PIN = pin;
  const legacy = new sqlite3.Database(process.env.DATABASE_PATH);
  await promisify(legacy.exec.bind(legacy))(`
    CREATE TABLE reports (id INTEGER PRIMARY KEY, date TEXT, total_motorcycles INTEGER,
      total_revenue INTEGER, notes TEXT, photo_path TEXT, created_at TEXT);
    INSERT INTO reports VALUES (1, '2024-01-08', 12, 36000, 'Shift lama', NULL, '2024-01-08');
  `);
  await promisify(legacy.close.bind(legacy))();
  const app = require('../server');
  db = require('../database');
  await db.ready;
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port + '/api';
  image = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#587866' } })
    .png()
    .toBuffer();
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (db) await new Promise((resolve) => db.close(resolve));
  for (const name of await fs.readdir(uploads)) await fs.unlink(path.join(uploads, name));
  await fs.rmdir(uploads);
  await fs.unlink(process.env.DATABASE_PATH);
  await fs.rmdir(fixture);
});

async function submitReport(date, count, photo, notes) {
  const body = new FormData();
  body.set('date', date);
  body.set('total_motorcycles', String(count));
  if (notes !== undefined) body.set('notes', notes);
  if (photo) body.set('photo', new Blob([photo], { type: 'image/png' }), 'lapangan.png');
  return fetch(base + '/reports', { method: 'POST', body });
}

async function create(date, count, photo = image) {
  const response = await submitReport(date, count, photo, 'Parkir tertib.');
  assert.equal(response.status, 201);
  return response.json();
}

async function checked(id) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const report = await (await fetch(base + '/reports/' + id)).json();
    if (report.photo_status !== 'pending') return report;
    await delay(25);
  }
  assert.fail('Pemeriksaan foto belum selesai');
}

test('laporan dari skema lama dapat dibaca setelah pembaruan', async () => {
  const response = await fetch(base + '/reports/1');
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.equal(report.notes, 'Shift lama');
  assert.equal(report.total_revenue, 36000);
  assert.equal(report.officer_name, 'Ucup');
  assert.equal(report.photo_path, null);
});

test('laporan baru ditolak jika foto atau catatan belum valid', async () => {
  const before = await (await fetch(base + '/reports')).json();
  const cases = [
    [undefined, 'Parkir tertib.', /Tambahkan foto lapangan/],
    [image, undefined, /Isi catatan kondisi parkir/],
    [image, ' \t\n ', /Isi catatan kondisi parkir/],
    [Buffer.alloc(0), 'Parkir tertib.', /Tambahkan foto lapangan/],
    [Buffer.from('Foto rusak'), 'Parkir tertib.', /Foto tidak dapat dibaca/]
  ];
  for (const [photo, notes, message] of cases) {
    const response = await submitReport('2026-08-16', 45, photo, notes);
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, message);
  }
  assert.deepEqual(await (await fetch(base + '/reports')).json(), before);
  assert.deepEqual(await fs.readdir(uploads), []);
});

test('ekspor Excel memakai rentang tanggal yang sama dengan rekap', async () => {
  const report = await create('2026-08-17', 95);
  await checked(report.id);
  const response = await fetch(base + '/reports/export?startDate=2026-08-17&endDate=2026-08-17');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /spreadsheetml/);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await response.arrayBuffer());
  const sheet = workbook.worksheets[0];
  assert.equal(sheet.rowCount, 2);
  assert.equal(sheet.getCell('B2').value, report.id);
  assert.match(sheet.getCell('D2').value, /Libur nasional/);
  assert.equal(sheet.getCell('I2').value, 285000);
  assert.equal(sheet.getCell('J2').value, 'Parkir tertib.');
});

test('hapus memerlukan PIN server dan membersihkan foto lokal laporan', async () => {
  const report = await create('2026-09-01', 20, image);
  await checked(report.id);
  const endpoint = base + '/reports/' + report.id;
  const photo = base + report.photo_path;
  for (const headers of [{}, { 'X-Admin-Pin': '0000' }]) {
    assert.equal((await fetch(endpoint, { method: 'DELETE', headers })).status, 403);
  }
  const evidence = await fetch(photo);
  assert.equal(evidence.headers.get('content-type'), 'image/webp');
  assert.equal((await sharp(Buffer.from(await evidence.arrayBuffer())).metadata()).format, 'webp');
  const remove = () => fetch(endpoint, { method: 'DELETE', headers: { 'X-Admin-Pin': pin } });
  assert.equal((await remove()).status, 200);
  assert.equal((await fetch(photo)).status, 404);
  assert.equal((await remove()).status, 404);
});

test('dua unggahan foto bersamaan menautkan duplikat ke laporan pertama', async () => {
  const gradient = Buffer.from(Array.from({ length: 9 * 8 }, (_, i) => 255 - (i % 9) * 24));
  const otherPhoto = await sharp(gradient, { raw: { width: 9, height: 8, channels: 1 } })
    .png()
    .toBuffer();
  const submitted = await Promise.all([
    create('2026-09-08', 10, otherPhoto),
    create('2026-09-07', 28, otherPhoto)
  ]);
  const [first, second] = submitted.sort((a, b) => a.id - b.id);
  assert.equal((await checked(first.id)).photo_status, 'valid');
  const repeat = await checked(second.id);
  assert.equal(repeat.photo_status, 'duplicate');
  assert.equal(repeat.duplicate_with_id, first.id);
  assert.equal(repeat.duplicate_date, first.date);
});
