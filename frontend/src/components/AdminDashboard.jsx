import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { format, startOfMonth, startOfWeek, subDays } from 'date-fns';
import {
  CalendarDays,
  ChartColumn,
  ChevronDown,
  ClipboardList,
  Download,
  RefreshCw,
  X
} from 'lucide-react';
import { exportReportsToExcel, getReports, seedSampleReports } from '../api';
import { money, RATE, reportDate, STANDARD_CAPACITY, todayInJepara } from '../utils/parking';
import { verifyReportPhotos } from '../utils/reportPhotos';
import ReportHistory from './admin/ReportHistory';
import ReportDialog from './admin/ReportDialog';

const ReportChart = lazy(() => import('./admin/ReportChart'));
const periods = [
  ['today', 'Hari ini'],
  ['7days', '7 hari terakhir'],
  ['week', 'Minggu ini'],
  ['month', 'Bulan ini'],
  ['all', 'Semua waktu'],
  ['custom', 'Rentang tanggal']
];

function rangeFor(period) {
  const endDate = todayInJepara();
  const today = new Date(endDate + 'T12:00:00');
  if (period === 'all') return { startDate: '', endDate: '' };
  const first = {
    today,
    '7days': subDays(today, 6),
    week: startOfWeek(today, { weekStartsOn: 1 }),
    month: startOfMonth(today)
  };
  return { startDate: format(first[period] || today, 'yyyy-MM-dd'), endDate };
}

function metricsFor(reports) {
  let revenue = 0,
    motors = 0,
    extra = 0,
    over = 0,
    overtime = 0;
  const dates = new Set();
  for (const r of reports) {
    const count = Number(r.total_motorcycles) || 0;
    revenue += Number(r.total_revenue) || 0;
    motors += count;
    dates.add(r.date);
    if (count > STANDARD_CAPACITY) {
      over++;
      extra += (count - STANDARD_CAPACITY) * RATE;
    }
    if (new Date(r.date + 'T12:00:00').getDay() === 6) overtime++;
  }
  const mean = reports.length ? motors / reports.length : 0;
  return {
    revenue,
    motors,
    extra,
    over,
    overtime,
    daily: dates.size ? Math.round(motors / dates.size) : 0,
    mean: Math.round(mean),
    occupancy: Math.round((100 * mean) / STANDARD_CAPACITY)
  };
}

function Totals({ reports }) {
  const values = useMemo(() => metricsFor(reports), [reports]);
  return (
    <dl className="totals sheet">
      <div>
        <dt>Total pemasukan</dt>
        <dd>
          <span className="metric-value">{money(values.revenue)}</span>
          <small>
            {reports.length} shift
            {values.extra > 0 && ' · ' + money(values.extra) + ' dari kelebihan kapasitas'}
          </small>
        </dd>
      </div>
      <div>
        <dt>Motor tercatat</dt>
        <dd>
          <span className="metric-value">{values.motors.toLocaleString('id-ID')}</span>
          <small>
            Rata-rata {values.daily} per hari
            {values.overtime > 0 && ' · ' + values.overtime + ' shift Sabtu'}
          </small>
        </dd>
      </div>
      <div>
        <dt>Kapasitas rata-rata</dt>
        <dd>
          <span className="metric-value">{values.occupancy}%</span>
          <small>
            {values.mean} dari {STANDARD_CAPACITY} motor per shift
            {values.over > 0 && ' · ' + values.over + ' shift di atas standar'}
          </small>
        </dd>
      </div>
    </dl>
  );
}

export default function AdminDashboard() {
  const [period, setPeriod] = useState('month');
  const [range, setRange] = useState(() => rangeFor('month'));
  const [reload, setReload] = useState(0);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [chartMode, setChartMode] = useState('bar');
  const [chartOpen, setChartOpen] = useState(false);
  const [viewMode, setViewMode] = useState(() =>
    window.matchMedia('(max-width: 720px)').matches ? 'cards' : 'table'
  );
  const invalid = Boolean(range.endDate && range.startDate && range.endDate < range.startDate);

  useEffect(() => {
    if (invalid) return;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const rows = await getReports(range, controller.signal);
        if (controller.signal.aborted) return;
        setReports(rows);
        setLoading(false);
        const checked = await verifyReportPhotos(rows, controller.signal);
        if (!controller.signal.aborted && checked !== rows) setReports(checked);
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoadError(error.friendlyMessage || 'Rekap belum dapat dimuat.');
        setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [range, reload, invalid]);

  function selectPeriod(value) {
    setPeriod(value);
    if (value !== 'custom') setRange(rangeFor(value));
  }

  async function exportFile() {
    setExporting(true);
    setNotice(null);
    try {
      const file = await exportReportsToExcel(range);
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Laporan_Parkir_' + format(new Date(), 'yyyyMMdd_HHmmss') + '.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice({ text: 'File Excel siap diunduh.' });
    } catch (error) {
      setNotice({ error: true, text: error.friendlyMessage || 'Excel belum bisa diunduh.' });
    } finally {
      setExporting(false);
    }
  }

  async function addSamples() {
    setSeeding(true);
    try {
      const result = await seedSampleReports();
      selectPeriod('7days');
      setNotice({ text: result.message });
    } catch (error) {
      setNotice({ error: true, text: error.friendlyMessage || 'Data contoh belum tersimpan.' });
    } finally {
      setSeeding(false);
    }
  }

  function onDeleted(id) {
    setReports((current) => current.filter((r) => r.id !== id));
    setDialog(null);
    setNotice({ text: 'Laporan #' + id + ' sudah dihapus.' });
    setReload((n) => n + 1);
  }

  return (
    <section className="page admin-page">
      <header className="page-heading">
        <h1>Rekap parkir</h1>
        <div className="page-actions">
          <button
            className="button"
            type="button"
            onClick={() => setReload((n) => n + 1)}
            disabled={loading || invalid}
          >
            <RefreshCw />
            Muat ulang
          </button>
          <button
            className="button primary"
            type="button"
            onClick={exportFile}
            disabled={exporting || loading || invalid || !!loadError || !reports.length}
          >
            <Download />
            {exporting ? 'Mengunduh…' : 'Ekspor Excel'}
          </button>
        </div>
      </header>
      <div className="period-bar">
        <div className="period-selector">
          <CalendarDays />
          <label htmlFor="period">Periode</label>
          <select id="period" value={period} onChange={(e) => selectPeriod(e.target.value)}>
            {periods.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {period === 'custom' ? (
          <div className="dates">
            <label>
              Dari
              <input
                type="date"
                value={range.startDate}
                onChange={(e) => setRange({ ...range, startDate: e.target.value })}
              />
            </label>
            <label>
              Sampai
              <input
                type="date"
                value={range.endDate}
                aria-invalid={invalid}
                onChange={(e) => setRange({ ...range, endDate: e.target.value })}
              />
            </label>
          </div>
        ) : (
          <span>
            {range.startDate === range.endDate && range.startDate
              ? reportDate(range.startDate)
              : range.startDate
                ? reportDate(range.startDate) + ' – ' + reportDate(range.endDate)
                : 'Seluruh laporan'}
          </span>
        )}
      </div>
      {notice && (
        <div
          className={'notice' + (notice.error ? ' issue' : '')}
          role={notice.error ? 'alert' : 'status'}
        >
          {notice.text}
          <button className="icon-button" aria-label="Tutup pesan" onClick={() => setNotice(null)}>
            <X />
          </button>
        </div>
      )}
      {invalid ? (
        <p role="alert" className="field-error">
          Tanggal akhir harus sama dengan atau sesudah tanggal awal.
        </p>
      ) : loading ? (
        <div role="status" className="sheet empty-state">
          Memuat laporan…
        </div>
      ) : loadError ? (
        <div className="sheet empty-state" role="alert">
          <h2>Rekap belum bisa dibuka</h2>
          <p>{loadError}</p>
          <button className="button" onClick={() => setReload((n) => n + 1)}>
            Coba lagi
          </button>
        </div>
      ) : (
        <>
          <Totals reports={reports} />
          {reports.length ? (
            <>
              <details
                className="sheet chart-section"
                open={chartOpen}
                onToggle={(e) => setChartOpen(e.currentTarget.open)}
              >
                <summary>
                  <ChartColumn />
                  <span>Arus motor per shift</span>
                  <ChevronDown className="disclosure-arrow" />
                </summary>
                {chartOpen && (
                  <Suspense
                    fallback={
                      <div className="empty-state" role="status">
                        Memuat grafik…
                      </div>
                    }
                  >
                    <ReportChart reports={reports} mode={chartMode} setMode={setChartMode} />
                  </Suspense>
                )}
              </details>
              <ReportHistory
                reports={reports}
                mode={viewMode}
                setMode={setViewMode}
                onDelete={(report) => setDialog({ action: 'delete', report })}
                onPhoto={(report) => setDialog({ action: 'photo', report })}
              />
            </>
          ) : (
            <div className="sheet empty-state">
              <ClipboardList />
              <h2>Belum ada laporan{period !== 'all' ? ' di periode ini' : ''}</h2>
              <p>Laporan yang disimpan petugas akan muncul di sini.</p>
              <div className="empty-actions">
                {period !== 'all' && (
                  <button className="button" onClick={() => selectPeriod('all')}>
                    Lihat semua waktu
                  </button>
                )}
                <button className="text-button" disabled={seeding} onClick={addSamples}>
                  {seeding ? 'Menambahkan…' : 'Isi data contoh'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {dialog && <ReportDialog {...dialog} onClose={() => setDialog(null)} onDeleted={onDeleted} />}
    </section>
  );
}
