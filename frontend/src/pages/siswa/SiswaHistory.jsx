import { useEffect, useState } from 'react';
import api from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';

export default function SiswaHistory() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/student/history?month=${month}`)
      .then((res) => setRecords(res.data.records || []))
      .finally(() => setLoading(false));
  }, [month]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900">Riwayat Kehadiran</h2>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium"
        />
      </div>

      {loading ? (
        <div className="p-6 text-center text-xs text-slate-500">Memuat riwayat...</div>
      ) : records.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-400">
          Belum ada catatan kehadiran pada bulan ini.
        </div>
      ) : (
        <div className="space-y-2.5">
          {records.map((rec) => (
            <div key={rec.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-slate-900">
                  {new Date(rec.date).toLocaleDateString('id-ID', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
                <p className="text-[11px] text-slate-500">
                  Masuk:{' '}
                  {rec.check_in_at
                    ? new Date(rec.check_in_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                    : '-'}{' '}
                  &bull; Pulang:{' '}
                  {rec.check_out_at
                    ? new Date(rec.check_out_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                    : '-'}
                </p>
                {rec.notes && <p className="text-[11px] text-slate-500 italic">{rec.notes}</p>}
              </div>
              <StatusBadge status={rec.status} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
