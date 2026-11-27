import { Image as ImageIcon, LayoutGrid, Table2, Trash2 } from 'lucide-react';
import {
  DEFAULT_OFFICER,
  money,
  reportDate,
  schedule,
  STANDARD_CAPACITY
} from '../../utils/parking';
import { photoUrl } from '../../utils/reportPhotos';

function PhotoStatus({ report }) {
  if (report.photo_status === 'duplicate') {
    return (
      <small className="photo-status warning-text">
        Mirip laporan{report.duplicate_with_id ? ' #' + report.duplicate_with_id : ''}
        {report.duplicate_date && ' · ' + reportDate(report.duplicate_date)}
      </small>
    );
  }
  const label =
    { valid: 'Terverifikasi', pending: 'Sedang diperiksa' }[report.photo_status] ||
    'Belum terverifikasi';
  return <small className="photo-status">{label}</small>;
}

function CapacityHint({ count }) {
  return count > STANDARD_CAPACITY ? (
    <small className="warning-text">+{count - STANDARD_CAPACITY} dari standar</small>
  ) : (
    <small>{Math.round((count / STANDARD_CAPACITY) * 100)}% standar</small>
  );
}

function DeleteButton({ report, onDelete }) {
  return (
    <button
      className="icon-button delete-button"
      type="button"
      onClick={() => onDelete(report)}
      aria-label={'Hapus laporan #' + report.id}
      title="Hapus laporan"
    >
      <Trash2 />
    </button>
  );
}

export default function ReportHistory({ reports, mode, setMode, onDelete, onPhoto }) {
  return (
    <section className="sheet history-section">
      <div className="section-header">
        <div>
          <h2>Riwayat shift</h2>
          <p>{reports.length} laporan</p>
        </div>
        <div className="segmented" role="group" aria-label="Tampilan riwayat">
          <button type="button" aria-pressed={mode === 'table'} onClick={() => setMode('table')}>
            <Table2 />
            Tabel
          </button>
          <button type="button" aria-pressed={mode === 'cards'} onClick={() => setMode('cards')}>
            <LayoutGrid />
            Kartu
          </button>
        </div>
      </div>
      {mode === 'table' ? (
        <div className="table-scroll" tabIndex="0" role="region" aria-label="Tabel laporan parkir">
          <table>
            <thead>
              <tr>
                <th>Tanggal &amp; shift</th>
                <th>Petugas</th>
                <th className="numeric">Motor</th>
                <th className="numeric">Pemasukan</th>
                <th>Foto lapangan</th>
                <th>Catatan</th>
                <th>
                  <span className="visually-hidden">Tindakan</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <th scope="row">
                    {reportDate(r.date)}
                    <small>{schedule(r.date)}</small>
                  </th>
                  <td>{r.officer_name || DEFAULT_OFFICER}</td>
                  <td className="numeric">
                    {r.total_motorcycles}
                    <CapacityHint count={r.total_motorcycles} />
                  </td>
                  <td className="numeric money-cell">{money(r.total_revenue)}</td>
                  <td>
                    {photoUrl(r.photo_path) ? (
                      <>
                        <button type="button" className="text-button" onClick={() => onPhoto(r)}>
                          <ImageIcon />
                          Lihat foto
                        </button>
                        <PhotoStatus report={r} />
                      </>
                    ) : (
                      <span className="muted">Tanpa foto</span>
                    )}
                  </td>
                  <td className="note-cell">{r.notes || '—'}</td>
                  <td>
                    <DeleteButton report={r} onDelete={onDelete} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="report-cards">
          {reports.map((r) => (
            <article key={r.id} className="report-card">
              <header>
                <div>
                  <h3>{reportDate(r.date)}</h3>
                  <small>{schedule(r.date)}</small>
                </div>
                <DeleteButton report={r} onDelete={onDelete} />
              </header>
              <dl className="receipt-lines">
                <div>
                  <dt>Petugas</dt>
                  <dd>{r.officer_name || DEFAULT_OFFICER}</dd>
                </div>
                <div>
                  <dt>Jumlah motor</dt>
                  <dd>
                    {r.total_motorcycles} motor
                    <CapacityHint count={r.total_motorcycles} />
                  </dd>
                </div>
                <div>
                  <dt>Pemasukan</dt>
                  <dd>{money(r.total_revenue)}</dd>
                </div>
              </dl>
              {r.notes && <p className="report-notes">{r.notes}</p>}
              {photoUrl(r.photo_path) ? (
                <div className="card-evidence">
                  <button
                    type="button"
                    onClick={() => onPhoto(r)}
                    aria-label={'Lihat foto laporan #' + r.id}
                  >
                    <img src={photoUrl(r.photo_path, true)} loading="lazy" alt="Foto lapangan" />
                  </button>
                  <PhotoStatus report={r} />
                </div>
              ) : (
                <small>Tanpa foto</small>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
