const STYLES = {
  hadir: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  terlambat: 'bg-amber-100 text-amber-800 border-amber-200',
  izin: 'bg-sky-100 text-sky-800 border-sky-200',
  sakit: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  alpha: 'bg-rose-100 text-rose-800 border-rose-200',
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  approved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  rejected: 'bg-rose-100 text-rose-800 border-rose-200',
};

const LABELS = {
  hadir: 'Hadir',
  terlambat: 'Terlambat',
  izin: 'Izin',
  sakit: 'Sakit',
  alpha: 'Alpha',
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
};

export default function StatusBadge({ status }) {
  const key = (status || '').toLowerCase();
  const cls = STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {LABELS[key] || status || '-'}
    </span>
  );
}
