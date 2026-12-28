import { useEffect, useState } from 'react';
import { FilePlus2, CheckCircle2, AlertTriangle } from 'lucide-react';
import api from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';

export default function SiswaLeaves() {
  const [leaves, setLeaves] = useState([]);
  const [form, setForm] = useState({
    date_start: new Date().toISOString().slice(0, 10),
    date_end: new Date().toISOString().slice(0, 10),
    type: 'sakit',
    reason: '',
  });
  const [attachment, setAttachment] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  const loadLeaves = () => {
    api.get('/student/leaves').then((res) => setLeaves(res.data.leaves || []));
  };

  useEffect(() => {
    loadLeaves();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);

    const fd = new FormData();
    fd.append('date_start', form.date_start);
    fd.append('date_end', form.date_end);
    fd.append('type', form.type);
    fd.append('reason', form.reason);
    if (attachment) fd.append('attachment', attachment);

    try {
      const res = await api.post('/student/leaves', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMessage({ type: 'success', text: res.data.message });
      setForm({ ...form, reason: '' });
      setAttachment(null);
      loadLeaves();
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Gagal mengirim pengajuan.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <FilePlus2 className="w-4 h-4 text-blue-600" />
          Ajukan Surat Izin / Sakit
        </h2>

        {message && (
          <div
            className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
              message.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {message.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tanggal Mulai</label>
              <input
                type="date"
                required
                value={form.date_start}
                onChange={(e) => setForm({ ...form, date_start: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tanggal Selesai</label>
              <input
                type="date"
                required
                value={form.date_end}
                onChange={(e) => setForm({ ...form, date_end: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Jenis</label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
            >
              <option value="sakit">Sakit</option>
              <option value="izin">Izin</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Alasan / Keterangan</label>
            <textarea
              required
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Tuliskan keterangan izin atau sakit..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Lampiran Surat (JPG/PNG/PDF, maks 2MB)</label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.pdf"
              onChange={(e) => setAttachment(e.target.files?.[0] || null)}
              className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm disabled:opacity-50"
          >
            {submitting ? 'Mengirim...' : 'Kirim Pengajuan'}
          </button>
        </form>
      </div>

      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Riwayat Pengajuan</h3>
        {leaves.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center text-xs text-slate-400">
            Belum ada pengajuan izin/sakit.
          </div>
        ) : (
          leaves.map((lv) => (
            <div key={lv.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 uppercase">
                  {lv.type} &bull; {lv.date_start.slice(0, 10)} s/d {lv.date_end.slice(0, 10)}
                </span>
                <StatusBadge status={lv.status} />
              </div>
              <p className="text-xs text-slate-600">{lv.reason}</p>
              {lv.review_notes && (
                <p className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg">
                  Catatan Guru: {lv.review_notes}
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
