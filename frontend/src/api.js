import axios from 'axios';

/**
 * Konfigurasi URL API & Server:
 * 1. Di Vercel Production (HTTPS): Menggunakan endpoint relatif '/api' yang di-forward
 *    secara otomatis oleh vercel.json ke server Azure VM (bebas masalah Mixed Content).
 * 2. Di Local Development (Vite): Menggunakan dev proxy '/api' yang mengarah ke http://localhost:3001
 * 3. Kustom (opsional): Mengambil nilai VITE_API_URL jika didefinisikan di environment.
 */
export const API_BASE_URL =
  import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '/api';

// Alamat server Azure VM (atau localhost saat development offline)
export const SERVER_BASE_URL =
  import.meta.env.VITE_SERVER_URL || new URL(API_BASE_URL, window.location.origin).origin;

export const baseURL = SERVER_BASE_URL;

// Buat instance Axios terpusat
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // Timeout 30 detik untuk upload foto / export excel
  headers: {
    Accept: 'application/json'
  }
});

// Response Interceptor untuk standarisasi format error
api.interceptors.response.use(
  (response) => response,
  (error) => {
    let friendlyMessage = 'Terjadi kesalahan pada sistem.';

    if (error.code === 'ECONNABORTED') {
      friendlyMessage =
        'Server belum merespons. Periksa koneksi dan lihat rekap sebelum mengirim ulang.';
    } else if (error.response) {
      const status = error.response.status;
      const data = error.response.data;

      if (status === 502 || status === 503 || status === 504) {
        friendlyMessage =
          data?.error?.message ||
          (typeof data?.error === 'string'
            ? data.error
            : 'Server belum dapat dihubungi. Coba lagi sebentar.');
      } else if (typeof data?.error === 'string') {
        friendlyMessage = data.error;
      } else if (typeof data?.error?.message === 'string') {
        friendlyMessage = data.error.message;
      } else if (typeof data?.message === 'string') {
        friendlyMessage = data.message;
      } else {
        friendlyMessage = 'Permintaan belum berhasil. Coba lagi sebentar.';
      }
    } else if (error.request) {
      friendlyMessage = 'Koneksi terputus. Periksa jaringan, lalu coba lagi.';
    } else {
      friendlyMessage =
        typeof error.message === 'string' ? error.message : 'Terjadi kendala yang tidak terduga.';
    }

    // Pastikan error.friendlyMessage dan error.message selalu bertipe string aman
    error.friendlyMessage = friendlyMessage;
    error.message = friendlyMessage;

    return Promise.reject(error);
  }
);

/**
 * Ambil daftar semua laporan (bisa filter rentang tanggal)
 * @param {Object} params - { startDate, endDate }
 */
export const getReports = async (params = {}, signal) => {
  const response = await api.get('/reports', { params, signal });
  return response.data;
};

/**
 * Kirim laporan baru dari petugas (termasuk foto bukti multipart)
 * @param {FormData} formData - form data berisi date, total_motorcycles, notes, photo
 */
export const createReport = async (formData) => {
  const response = await api.post('/reports', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
  return response.data;
};

/**
 * Ambil ringkasan analitik dan metrik agregasi laporan parkir
 * @param {Object} params - { startDate, endDate }
 */
export const getReportsSummary = async (params = {}) => {
  const response = await api.get('/reports/summary', { params });
  return response.data;
};

/**
 * Ambil detail satu laporan berdasarkan ID
 * @param {number|string} id - ID laporan
 */
export const getReportById = async (id) => {
  const response = await api.get(`/reports/${id}`);
  return response.data;
};

/**
 * Hapus data laporan berdasarkan ID (khusus otorisasi admin)
 * @param {number|string} id - ID laporan
 */
export const deleteReport = async (id, pin) => {
  const response = await api.delete(`/reports/${id}`, { headers: { 'X-Admin-Pin': pin } });
  return response.data;
};

/**
 * Generate 7 data sample uji coba ke database
 */
export const seedSampleReports = async () => {
  const response = await api.post('/reports/seed');
  return response.data;
};

/**
 * Unduh spreadsheet Excel laporan parkir
 * @param {Object} params - { startDate, endDate }
 */
export const exportReportsToExcel = async (params = {}) => {
  const response = await api.get('/reports/export', {
    params,
    responseType: 'blob'
  });
  return response.data;
};

/**
 * Cek status kesehatan koneksi server backend
 */
export const checkServerHealth = async () => {
  try {
    const response = await api.get('/health', { timeout: 6000 });
    return { ok: response.data?.status === 'online' };
  } catch (err) {
    return { ok: false, error: err.message };
  }
};

export default api;
