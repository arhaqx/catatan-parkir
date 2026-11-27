import { useEffect, useRef, useState } from 'react';
import * as m from 'motion/react-m';
import {
  ArrowRight,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  CircleAlert,
  ImagePlus,
  Minus,
  Motorbike,
  Plus,
  RotateCcw,
  Save,
  Trash2
} from 'lucide-react';
import { createReport } from '../api';
import {
  capacityLabel,
  DEFAULT_OFFICER,
  MAX_CAPACITY,
  MAX_PHOTO_BYTES,
  money,
  RATE,
  reportDate,
  schedule,
  STANDARD_CAPACITY,
  todayInJepara
} from '../utils/parking';

function CapacityMeter({ count }) {
  const percent = Math.round((count / STANDARD_CAPACITY) * 100);
  return (
    <div className="capacity-meter">
      <div className="capacity-caption">
        <span>Standar {STANDARD_CAPACITY} motor</span>
        <b>{percent}%</b>
      </div>
      <div className="capacity-bays" aria-hidden="true">
        {Array.from({ length: MAX_CAPACITY / 5 }, (_, index) => (
          <span key={index} className={index * 5 >= STANDARD_CAPACITY ? 'reserve' : undefined}>
            <i
              style={{ transform: 'scaleX(' + Math.min(1, Math.max(0, count / 5 - index)) + ')' }}
            />
          </span>
        ))}
      </div>
      <div className="meter-scale" aria-hidden="true">
        <span>0</span>
        <span>90</span>
        <span>110</span>
      </div>
      <p className="capacity-note">{capacityLabel(count)}</p>
    </div>
  );
}

function Evidence({
  file,
  preview,
  onChoose,
  onRemove,
  notes,
  onNotes,
  photoError,
  notesInvalid,
  onKeepPhoto,
  photoInput,
  notesInput
}) {
  return (
    <div className="entry-part evidence-section">
      <div role="group" aria-labelledby="photo-label" aria-describedby="photo-limit">
        <div className="field-title">
          <span id="photo-label">
            Foto lapangan <small>(wajib)</small>
          </span>
          <small id="photo-limit">Maks. 10 MB</small>
        </div>
        {file && preview && (
          <m.figure
            key={preview}
            className="photo-preview"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <img src={preview} alt="Pratinjau foto lapangan" />
            <button
              type="button"
              className="icon-button"
              onClick={onRemove}
              aria-label="Hapus lampiran foto"
            >
              <Trash2 />
            </button>
          </m.figure>
        )}
        <div className="photo-controls">
          <label className="file-control">
            <Camera />
            Ambil foto
            <input
              ref={photoInput}
              type="file"
              aria-label="Ambil foto lapangan"
              aria-invalid={Boolean(photoError)}
              aria-describedby={photoError ? 'photo-error' : undefined}
              accept="image/*"
              capture="environment"
              onChange={onChoose}
            />
          </label>
          <label className="file-control">
            <ImagePlus />
            {file ? 'Ganti foto' : 'Pilih dari galeri'}
            <input
              type="file"
              id="photo-gallery"
              aria-label={file ? 'Ganti foto dari galeri' : 'Pilih dari galeri'}
              aria-invalid={Boolean(photoError)}
              aria-describedby={photoError ? 'photo-error' : undefined}
              accept="image/*"
              onChange={onChoose}
            />
          </label>
        </div>
        {photoError && (
          <p id="photo-error" className="field-error" role="alert">
            {photoError}
          </p>
        )}
        {photoError && file && (
          <button type="button" className="text-button" onClick={onKeepPhoto}>
            Gunakan foto sebelumnya
          </button>
        )}
      </div>
      <label className="field" htmlFor="notes">
        Catatan lapangan <small>(wajib)</small>
      </label>
      <textarea
        ref={notesInput}
        id="notes"
        rows="2"
        required
        value={notes}
        aria-invalid={notesInvalid}
        aria-describedby={notesInvalid ? 'notes-error' : undefined}
        onChange={(e) => onNotes(e.target.value)}
        placeholder="Misalnya parkir tertib."
      />
      {notesInvalid && (
        <p id="notes-error" className="field-error" role="alert">
          Isi catatan kondisi parkir.
        </p>
      )}
    </div>
  );
}

function SavedReport({ report, onNew }) {
  const title = useRef(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  return (
    <section className="page saved-page">
      <m.div
        className="saved-receipt"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="saved-head">
          <span className="saved-check">
            <Check />
          </span>
          <h1 tabIndex="-1" ref={title}>
            Laporan tersimpan
          </h1>
          {report.id && <p>Nomor laporan #{report.id}</p>}
        </div>
        <dl className="receipt-lines">
          <div>
            <dt>Tanggal</dt>
            <dd>{reportDate(report.date, 'long')}</dd>
          </div>
          <div>
            <dt>Petugas</dt>
            <dd>{report.officer_name}</dd>
          </div>
          <div>
            <dt>Jumlah motor</dt>
            <dd>{report.total_motorcycles} motor</dd>
          </div>
          {report.photo_path && (
            <div>
              <dt>Foto lapangan</dt>
              <dd>Terlampir</dd>
            </div>
          )}
        </dl>
        <div className="saved-total">
          <span>Pemasukan</span>
          <strong>{money(report.total_revenue)}</strong>
        </div>
        <button type="button" className="button primary" onClick={onNew}>
          Catat shift berikutnya
          <ArrowRight />
        </button>
      </m.div>
    </section>
  );
}

export default function EmployeeForm({ offline }) {
  const [date, setDate] = useState(todayInJepara);
  const [amount, setAmount] = useState('');
  const [officerType, setOfficerType] = useState('default');
  const [otherName, setOtherName] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [checkEvidence, setCheckEvidence] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const [saved, setSaved] = useState(null);
  const [shiftOpen, setShiftOpen] = useState(() => window.matchMedia('(min-width: 721px)').matches);
  const busy = useRef(false);
  const countInput = useRef(null);
  const dateInput = useRef(null);
  const officerInput = useRef(null);
  const shiftDetails = useRef(null);
  const photoInput = useRef(null);
  const notesInput = useRef(null);
  const count = Number(amount);
  const outOfRange = !Number.isInteger(count) || count < 0 || count > MAX_CAPACITY;
  const officer = officerType === 'default' ? DEFAULT_OFFICER : otherName.trim();
  const shift = schedule(date);
  const shiftNotes = notes.trim();

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function updateCount(value) {
    setAmount(value);
    setFieldError('');
    setSendError('');
  }

  function adjust(delta) {
    updateCount(String(Math.max(0, Math.min(MAX_CAPACITY, count + delta))));
  }

  function choosePhoto(event) {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    if (
      !chosen.size ||
      chosen.size > MAX_PHOTO_BYTES ||
      (chosen.type && !chosen.type.startsWith('image/'))
    ) {
      setPhotoError('Pilih file gambar dengan ukuran maksimal 10 MB.');
      return;
    }
    setPhotoError('');
    setSendError('');
    setFile(chosen);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy.current) return;
    if (count < 1 || outOfRange) {
      setFieldError('count');
      countInput.current.focus();
      return;
    }
    if (!date || !dateInput.current.validity.valid) {
      shiftDetails.current.open = true;
      setFieldError('date');
      dateInput.current.focus();
      return;
    }
    if (!officer) {
      shiftDetails.current.open = true;
      setFieldError('officer');
      officerInput.current.focus();
      return;
    }
    if (!file || photoError || !shiftNotes) {
      setCheckEvidence(true);
      const firstInvalid = !file || photoError ? photoInput : notesInput;
      firstInvalid.current.focus();
      return;
    }

    const data = new FormData();
    data.set('date', date);
    data.set('total_motorcycles', String(count));
    data.set('officer_name', officer);
    data.set('notes', shiftNotes);
    data.set('photo', file);
    busy.current = true;
    setSending(true);
    setSendError('');
    try {
      const result = await createReport(data);
      setSaved(result);
      setAmount('');
      setOfficerType('default');
      setOtherName('');
      setNotes('');
      setFile(null);
      setPhotoError('');
      setCheckEvidence(false);
      setFieldError('');
      window.scrollTo(0, 0);
    } catch (error) {
      setSendError(error.friendlyMessage || 'Periksa koneksi lalu coba simpan lagi.');
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  if (saved) return <SavedReport report={saved} onNew={() => setSaved(null)} />;
  const invalidCount = outOfRange || fieldError === 'count';
  return (
    <section className="page employee-page">
      <header className="page-heading">
        <h1>Catat parkir</h1>
        <p className="page-date">
          <CalendarDays />
          {reportDate(date, 'long')}
        </p>
      </header>

      <form className="entry-layout" onSubmit={submit} noValidate aria-busy={sending}>
        <fieldset className="entry-sheet sheet" disabled={sending}>
          <legend className="visually-hidden">Isian laporan parkir</legend>
          <section className="entry-part count-part">
            <div className="part-heading">
              <h2>
                <label htmlFor="count">Jumlah motor</label>
              </h2>
              <button
                type="button"
                className="text-button reset-count"
                onClick={() => updateCount('')}
                disabled={!amount}
              >
                <RotateCcw />
                Atur ulang
              </button>
            </div>
            <div className={'count-control' + (invalidCount ? ' invalid' : '')}>
              <button
                type="button"
                aria-label="Kurangi satu motor"
                onClick={() => adjust(-1)}
                disabled={count <= 0}
              >
                <Minus />
              </button>
              <div className="count-entry">
                <input
                  ref={countInput}
                  id="count"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={MAX_CAPACITY}
                  step="1"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => updateCount(e.target.value)}
                  aria-invalid={invalidCount}
                  aria-describedby={invalidCount ? 'count-error' : undefined}
                />
                <span>motor</span>
              </div>
              <button
                type="button"
                aria-label="Tambah satu motor"
                onClick={() => adjust(1)}
                disabled={count >= MAX_CAPACITY}
              >
                <Plus />
              </button>
            </div>
            {invalidCount && (
              <p id="count-error" className="field-error" role="alert">
                Isi jumlah motor antara 1 dan 110.
              </p>
            )}
            <div className="quick-controls">
              <div className="delta-buttons">
                {[-10, 5, 10].map((delta) => (
                  <button
                    type="button"
                    key={delta}
                    className="small-button"
                    aria-label={(delta > 0 ? 'Tambah ' : 'Kurangi ') + Math.abs(delta) + ' motor'}
                    onClick={() => adjust(delta)}
                    disabled={delta > 0 ? count >= MAX_CAPACITY : count <= 0}
                  >
                    {delta > 0 ? '+' : '−'}
                    {Math.abs(delta)}
                  </button>
                ))}
              </div>
              <label className="preset-control">
                <span className="visually-hidden">Isi jumlah cepat</span>
                <select value="" onChange={(e) => updateCount(e.target.value)}>
                  <option value="" disabled>
                    Isi cepat
                  </option>
                  <option value={STANDARD_CAPACITY}>Standar · 90 motor</option>
                  <option value={MAX_CAPACITY}>Darurat · 110 motor</option>
                </select>
                <ChevronDown />
              </label>
            </div>
            {count > STANDARD_CAPACITY && !outOfRange && (
              <p className="capacity-alert">
                <CircleAlert />
                Lebih {count - STANDARD_CAPACITY} motor dari standar.
              </p>
            )}
          </section>

          <details
            className="entry-part shift-part"
            open={shiftOpen}
            ref={shiftDetails}
            onToggle={(e) => setShiftOpen(e.currentTarget.open)}
          >
            <summary className="shift-disclosure">
              <span>Detail shift</span>
              {!shiftOpen && (
                <small>
                  {officer || 'Pilih petugas'}
                  {shift && ' · ' + shift}
                </small>
              )}
              <ChevronDown className="disclosure-arrow" />
            </summary>
            <div className="field-grid">
              <div>
                <label className="field" htmlFor="shift-date">
                  Tanggal laporan
                </label>
                <input
                  ref={dateInput}
                  id="shift-date"
                  type="date"
                  required
                  value={date}
                  aria-invalid={fieldError === 'date'}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setFieldError('');
                  }}
                />
                {fieldError === 'date' && (
                  <p className="field-error" role="alert">
                    Pilih tanggal laporan.
                  </p>
                )}
              </div>
              <div>
                <label className="field" htmlFor="officer">
                  Petugas
                </label>
                <select
                  id="officer"
                  value={officerType}
                  onChange={(e) => {
                    setOfficerType(e.target.value);
                    setFieldError('');
                  }}
                >
                  <option value="default">{DEFAULT_OFFICER}</option>
                  <option value="other">Petugas pengganti</option>
                </select>
              </div>
            </div>
            {officerType === 'other' && (
              <div className="extra-field">
                <label className="field" htmlFor="other-name">
                  Nama petugas pengganti
                </label>
                <input
                  ref={officerInput}
                  id="other-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={otherName}
                  aria-invalid={fieldError === 'officer'}
                  onChange={(e) => {
                    setOtherName(e.target.value);
                    setFieldError('');
                  }}
                />
                {fieldError === 'officer' && (
                  <p className="field-error" role="alert">
                    Isi nama petugas yang berjaga.
                  </p>
                )}
              </div>
            )}
            {shift && (
              <p className="shift-caption">
                <span className="shift-dot" />
                {shift}
              </p>
            )}
          </details>
          <Evidence
            file={file}
            preview={preview}
            notes={notes}
            onNotes={setNotes}
            photoError={photoError || (checkEvidence && !file ? 'Tambahkan foto lapangan.' : '')}
            notesInvalid={checkEvidence && !shiftNotes}
            onChoose={choosePhoto}
            onRemove={() => {
              setFile(null);
              setPhotoError('');
              photoInput.current.focus();
            }}
            onKeepPhoto={() => {
              setPhotoError('');
              photoInput.current.focus();
            }}
            photoInput={photoInput}
            notesInput={notesInput}
          />
        </fieldset>

        <aside className="shift-summary" aria-label="Ringkasan laporan">
          <div className="summary-top">
            <div className="summary-heading">
              <h2>Estimasi pemasukan</h2>
              <Motorbike />
            </div>
            <div className="summary-value">{outOfRange ? '—' : money(count * RATE)}</div>
            <p className="summary-calculation">
              {outOfRange ? 'Periksa jumlah motor' : money(RATE) + ' × ' + count + ' motor'}
            </p>
            {!outOfRange && <CapacityMeter count={count} />}
          </div>
          <div className="summary-bottom">
            <dl className="receipt-lines">
              <div>
                <dt>Petugas</dt>
                <dd>{officer || '—'}</dd>
              </div>
              <div>
                <dt>Batas darurat</dt>
                <dd>{MAX_CAPACITY} motor</dd>
              </div>
            </dl>
            {offline && (
              <p className="inline-notice">
                <CircleAlert />
                Koneksi terputus. Periksa jaringan sebelum menyimpan.
              </p>
            )}
            {sendError && (
              <p className="field-error send-error" role="alert">
                {sendError}
              </p>
            )}
            <button type="submit" className="button primary save-button" disabled={sending}>
              <Save />
              <span>{sending ? 'Menyimpan…' : 'Simpan laporan'}</span>
            </button>
          </div>
        </aside>
      </form>
    </section>
  );
}
