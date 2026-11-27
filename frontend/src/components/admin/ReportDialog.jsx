import { useEffect, useRef, useState } from 'react';
import * as m from 'motion/react-m';
import { X } from 'lucide-react';
import { deleteReport } from '../../api';
import { DEFAULT_OFFICER, reportDate } from '../../utils/parking';
import { photoUrl } from '../../utils/reportPhotos';

export default function ReportDialog({ action, report, onClose, onDeleted }) {
  const dialog = useRef(null);
  const pending = useRef(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const photo = action === 'photo';
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  async function confirm(event) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setDeleting(true);
    setError('');
    try {
      await deleteReport(report.id, pin);
      onDeleted(report.id);
    } catch (err) {
      setError(err.friendlyMessage || 'Laporan belum terhapus. Coba lagi.');
    } finally {
      pending.current = false;
      setDeleting(false);
    }
  }

  return (
    <dialog
      className={'report-dialog' + (photo ? ' photo-dialog' : '')}
      ref={dialog}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!pending.current) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending.current) onClose();
      }}
    >
      <m.div className="dialog-inner" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
        <div className="part-heading">
          <h2 id="dialog-title">{photo ? 'Foto lapangan' : 'Hapus laporan?'}</h2>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={deleting}
            aria-label="Tutup dialog"
          >
            <X />
          </button>
        </div>
        <p>
          #{report.id} · {reportDate(report.date)} · {report.officer_name || DEFAULT_OFFICER}
        </p>
        {photo ? (
          <img
            className="full-photo"
            src={photoUrl(report.photo_path)}
            alt={'Foto lapangan ' + reportDate(report.date)}
          />
        ) : (
          <form onSubmit={confirm}>
            <label className="field" htmlFor="admin-pin">
              PIN admin
            </label>
            <input
              id="admin-pin"
              type="password"
              autoFocus
              autoComplete="off"
              inputMode="numeric"
              required
              value={pin}
              disabled={deleting}
              onChange={(e) => {
                setPin(e.target.value);
                setError('');
              }}
            />
            {error && (
              <p role="alert" className="field-error">
                {error}
              </p>
            )}
            <div className="dialog-actions">
              <button className="button" type="button" onClick={onClose} disabled={deleting}>
                Batal
              </button>
              <button type="submit" className="button danger" disabled={deleting}>
                {deleting ? 'Menghapus…' : 'Hapus laporan'}
              </button>
            </div>
          </form>
        )}
      </m.div>
    </dialog>
  );
}
