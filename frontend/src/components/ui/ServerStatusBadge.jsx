const labels = { online: 'Terhubung', offline: 'Terputus', checking: 'Memeriksa' };

export default function ServerStatusBadge({ status }) {
  return (
    <span
      className={'connection ' + status}
      role="status"
      aria-label={'Koneksi server: ' + labels[status]}
    >
      <i aria-hidden="true" />
      {labels[status]}
    </span>
  );
}
