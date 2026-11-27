# 🏍️ Catatan Parkir Pabrik (Factory Parking Management System)

[![CI Pipeline](https://github.com/arhaqx/catatan-parkir/actions/workflows/ci.yml/badge.svg)](https://github.com/arhaqx/catatan-parkir/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-20.19%20%7C%2022.12%2B-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite&logoColor=white)

Sistem pencatatan harian dan manajemen operasional parkir kendaraan roda dua internal pabrik. Aplikasi full-stack modern ini mencakup pencatatan shift petugas lapangan dengan bukti dokumentasi foto, verifikasi keaslian foto (dHash), integrasi kalender hari libur nasional, kalkulasi tarif otomatis, proteksi keamanan PIN, dashboard analitik admin, dan ekspor data ke Microsoft Excel (.xlsx).

---

## 🚀 Fitur Utama

### 👨‍💼 Form Petugas (Mobile & Desktop Friendly)
- Tanggal dan petugas terisi otomatis. Masukkan jumlah motor, lampirkan foto, isi catatan, lalu simpan laporan. Indikator menunjukkan kapasitas standar 90 motor dan batas darurat 110.
- **Pemilihan Penanggung Jawab (PIC):** Opsi penanggung jawab shift (Ucup / Petugas lainnya) sebelum pengiriman laporan.
- **Kalkulasi Pendapatan Otomatis:** Perhitungan otomatis total pendapatan berdasarkan tarif flat per motor (Rp3.000/unit).
- Foto lapangan dapat diambil lewat kamera atau galeri. Foto disimpan di Cloudinary jika dikonfigurasi, atau sebagai WebP di `backend/uploads` jika memakai penyimpanan lokal.
- **Deteksi Hari Libur & Kalender Indonesia:** Deteksi otomatis hari kerja (Senin–Jumat), Sabtu (Lembur), serta Minggu & Hari Libur Nasional.
- **Navigasi Docked Mobile:** Tampilan responsif dengan *bottom tab bar navigation* yang nyaman diakses via ponsel / iOS Safari.

### 📊 Dashboard Admin & Monitoring
- **Metrik Analitik & Ringkasan:** Pantau total pemasukan, total unit motor, rata-rata harian, serta *capacity gauge* visual.
- **Verifikasi Keaslian Foto (Visual dHash):** Sistem pengecekan keaslian foto berbasis algoritma *difference hash* (dHash) untuk mendeteksi foto duplikat atau foto lama yang diunggah ulang.
- Penghapusan laporan memerlukan PIN yang diperiksa server. Atur nilainya dengan `ADMIN_PIN` di backend. Nilai bawaan tetap `1312`.
- **Filter Rentang Tanggal:** Filter laporan berdasarkan tanggal tertentu untuk audit berkala.
- **Ekspor Excel (.xlsx):** Download rekapitulasi data lengkap dengan styling header, status shift, tarif, dan link foto.
- **Data Generator (Seed Demo):** Tombol generator data simulasi untuk kebutuhan testing dan demonstrasi instan.

---

## 🛠️ Tech Stack

### Frontend
- **Framework & Bundler:** React 19 + Vite
- CSS responsif, Barlow lokal, serta tema terang dan gelap.
- **Routing:** React Router DOM (v7)
- Lucide React untuk ikon, Motion untuk umpan balik, dan kontrol tanggal bawaan perangkat.
- **HTTP Client:** Axios

### Backend
- Node.js dan Express 5.
- **Database:** SQLite3 (`database.sqlite`)
- **Image Processing & Storage:** Multer, Cloudinary SDK, Sharp (dHash Image Hasher)
- **Spreadsheet Generator:** ExcelJS
- **Date & Calendar Utility:** date-fns + dataset Hari Libur Nasional Indonesia
- **Process Manager:** PM2 (Production background)
- **Testing:** Native Node.js Test Runner (`node:test`, `node:assert`)
- **CI/CD:** GitHub Actions

---

## 📁 Struktur Direktori

```plaintext
catatan-parkir/
├── .github/
│   └── workflows/
│       └── ci.yml                 # GitHub Actions CI workflow
├── backend/
│   ├── routes/
│   │   └── reports.js             # Endpoint laporan, upload Cloudinary, & export Excel
│   ├── utils/
│   │   ├── photoVerification.js   # Verifikasi visual dHash foto duplikat
│   │   └── indonesiaHolidays.js   # Kalender libur nasional & jadwal shift
│   ├── tests/
│   │   ├── indonesiaHolidays.test.js
│   │   ├── photoVerification.test.js
│   │   └── reportsCalculation.test.js
│   ├── database.js                # Inisialisasi koneksi & skema SQLite
│   ├── database.sqlite            # File database lokal SQLite
│   ├── server.js                  # Express server entry point (Port 3001)
│   ├── .env.example               # Template konfigurasi environment
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── EmployeeForm.jsx   # Form pencatatan petugas lapangan
│   │   │   ├── AdminDashboard.jsx # Dashboard admin, analitik, & verifikasi foto
│   │   │   └── ui/BottomNav.jsx   # Floating mobile docked navigation
│   │   ├── utils/
│   │   │   └── indonesiaHolidays.js
│   │   ├── api.js                 # Konfigurasi Axios & API client
│   │   ├── App.jsx                # Routing & layout utama
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
└── README.md
```

---

## ⚙️ Panduan Instalasi & Menjalankan

### 1. Prasyarat
- Node.js 20.x mulai 20.19, atau 22.12 dan seterusnya. [Node.js](https://nodejs.org/)
- Akun Cloudinary bersifat opsional. Untuk penyimpanan lokal, sediakan direktori persisten dengan hak tulis untuk backend. [Cloudinary](https://cloudinary.com/)

### 2. Setup Backend

```bash
cd backend
npm install
```

Salin file `.env.example` ke `.env` lalu sesuaikan konfigurasi Anda:
```bash
cp .env.example .env
```

Contoh variabel pada `.env`:
```env
PORT=3001
ADMIN_PIN=1312
# Kosongkan ketiganya untuk menyimpan foto di backend/uploads
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Jalankan server backend:
```bash
# Mode development (auto-reload)
npm run dev

# Mode production
npm start

# Atau menggunakan PM2 (Production background)
pm2 start server.js --name "parkir-api"
```
Server akan aktif di `http://localhost:3001`.

### 3. Menjalankan Unit Test Backend

Backend dilengkapi dengan test suite otomatis menggunakan test runner bawaan Node.js:
```bash
cd backend
npm test
```

### 4. Setup Frontend

Buka terminal baru dan masuk ke direktori frontend:
```bash
cd frontend
npm install
```

Jalankan development server:
```bash
npm run dev
```
Akses aplikasi melalui browser (default `http://localhost:5173`).

---

## 🔌 Dokumentasi REST API

Base URL: `http://localhost:3001/api`

| Method | Endpoint | Deskripsi | Parameter / Payload |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Status API dan konfigurasi Cloudinary | - |
| `GET` | `/reports` | Mengambil daftar riwayat laporan | Query: `startDate`, `endDate` |
| `GET` | `/reports/summary` | Ringkasan metrik agregasi & analitik | Query: `startDate`, `endDate` |
| `GET` | `/reports/:id` | Mengambil data detail laporan tunggal | Path param: `id` |
| `POST` | `/reports` | Menyimpan laporan shift parkir baru | `multipart/form-data` dengan `date`, `total_motorcycles`, `notes`, dan `photo` (file maks. 10 MB). `officer_name` opsional. |
| `DELETE` | `/reports/:id` | Menghapus laporan dan foto lokal yang melekat | Header `X-Admin-Pin` sesuai nilai `ADMIN_PIN` |
| `POST` | `/reports/seed` | Generate data simulasi 7 hari untuk demo | - |
| `GET` | `/reports/export` | Unduh rekap laporan dalam format file `.xlsx` | Query: `startDate`, `endDate` |


## 🔧 Pemecahan Masalah (Troubleshooting)

- **Database Locked (SQLite):** Jika muncul error `SQLITE_BUSY`, sistem telah dilengkapi dengan `PRAGMA busy_timeout = 5000` (5 detik) untuk antrean query. Jika diperlukan restart: `pm2 restart parkir-api`.
- **Upload Foto Timeout:** Pastikan kredensial Cloudinary di file `.env` sudah benar dan format file gambar bertipe JPEG/PNG/WebP.

### 🌐 Format Respon & Kode Status HTTP

| HTTP Code | Arti / Status | Keterangan |
| :--- | :--- | :--- |
| `200 OK` | Berhasil | Data berhasil diambil atau diproses |
| `201 Created` | Berhasil Dibuat | Laporan baru berhasil disimpan ke database |
| `400 Bad Request` | Permintaan Tidak Valid | Parameter atau payload validasi gagal (format tanggal/angka salah) |
| `403 Forbidden` | Penghapusan ditolak | PIN admin kosong atau keliru |
| `404 Not Found` | Tidak Ditemukan | ID laporan tidak ditemukan pada sistem |
| `500 Server Error` | Kesalahan Internal | Kesalahan koneksi database atau upload Cloudinary |

## 📚 Dokumentasi Lanjutan

- [Arsitektur Sistem & Desain Teknis (ARCHITECTURE.md)](./ARCHITECTURE.md)
- [Panduan Kontribusi (CONTRIBUTING.md)](./CONTRIBUTING.md)
- [Panduan Deployment Server (DEPLOYMENT.md)](./DEPLOYMENT.md)
- [Glosarium Istilah Teknis (GLOSSARY.md)](./GLOSSARY.md)
- [Tanya Jawab Operasional (FAQ.md)](./FAQ.md)
- [Prosedur Backup & Restore (BACKUP_RESTORE.md)](./BACKUP_RESTORE.md)
- [Pemeliharaan Rutin Server (MAINTENANCE.md)](./MAINTENANCE.md)
- [Kesiapsiagaan Bencana (DISASTER_RECOVERY.md)](./DISASTER_RECOVERY.md)
- [Strategi Percabangan Git (BRANCHING_STRATEGY.md)](./BRANCHING_STRATEGY.md)
- [Audit Keamanan & Dependensi (AUDIT.md)](./AUDIT.md)
- [Panduan Pengujian Otomatis (TESTING.md)](./TESTING.md)
- [Struktur Direktori Repositori (PROJECT_STRUCTURE.md)](./PROJECT_STRUCTURE.md)
- [Peta Jalan Pengembangan (ROADMAP.md)](./ROADMAP.md)
- [Kebijakan Keamanan (SECURITY.md)](./SECURITY.md)
- [Pedoman Kode Etik (CODE_OF_CONDUCT.md)](./CODE_OF_CONDUCT.md)
- [Catatan Rilis & Perubahan (CHANGELOG.md)](./CHANGELOG.md)

---

## 📄 Lisensi
Proyek ini dilisensikan di bawah lisensi [MIT License](./LICENSE).

---

## 👤 Penulis
- **Muhammad Arinal** ([@arhaqx](https://github.com/arhaqx))
