import { useEffect, useState } from 'react';
import api from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';

export default function OrtuHistory() {
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [records, setRecords] = useState([]);

  useEffect(() => {
    api.get('/parent/dashboard').then((res) => {
      const ch = res.data.children || [];
      setChildren(ch);
      if (ch.length) setSelectedChildId(String(ch[0].id));
    });
  }, []);

  useEffect(() => {
    if (!selectedChildId) return;
    api
      .get(`/parent/children/${selectedChildId}/history?month=${month}`)
      .then((res) => setRecords(res.data.records || []));
  }, [selectedChildId, month]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
        <h2 className="text-sm font-bold text-slate-900">Riwayat Bulanan Anak</h2>
        <div className="grid grid-cols-2 gap-2">
          <select
            value={selectedChildId}
            onChange={(e) => setSelectedChildId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
          >
            {children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
          />
        </div>
      </div>

      <div className="space-y-2.5">
        {records.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-400">
            Belum ada catatan kehadiran pada bulan ini.
          </div>
        ) : (
          records.map((rec) => (
            <div key={rec.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {new Date(rec.date).toLocaleDateString('id-ID', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
                <p className="text-[11px] text-slate-500">
                  Masuk: {rec.check_in_at ? new Date(rec.check_in_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'}
                  {' • '}
                  Pulang: {rec.check_out_at ? new Date(rec.check_out_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'}
                </p>
              </div>
              <StatusBadge status={rec.status} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
