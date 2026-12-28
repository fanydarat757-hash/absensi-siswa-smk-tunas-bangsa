import { useEffect, useState } from 'react';
import { Check, X, FileText } from 'lucide-react';
import api from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import ProtectedImage from '../../components/ProtectedImage';

export default function GuruLeaves() {
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState({});
  const [previewId, setPreviewId] = useState(null);

  const load = () => {
    setLoading(true);
    api
      .get('/teacher/leaves')
      .then((res) => setLeaves(res.data.leaves || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleReview = async (id, status) => {
    await api.post(`/teacher/leaves/${id}/review`, {
      status,
      review_notes: notes[id] || '',
    });
    load();
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Verifikasi Surat Izin / Sakit Siswa</h2>
        <p className="text-xs text-slate-500">Persetujuan otomatis mengisi status kehadiran siswa pada rentang tanggal izin.</p>
      </div>

      {loading ? (
        <div className="py-8 text-center text-xs text-slate-500">Memuat pengajuan...</div>
      ) : leaves.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
          Tidak ada pengajuan izin/sakit.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {leaves.map((lv) => (
            <div key={lv.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-sm text-slate-900">{lv.student?.user?.name}</p>
                  <p className="text-xs text-slate-500">
                    {lv.student?.school_class?.name} &bull; NIS: {lv.student?.nis}
                  </p>
                </div>
                <StatusBadge status={lv.status} />
              </div>

              <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1">
                <p className="font-semibold uppercase text-slate-700">
                  {lv.type} &bull; {lv.date_start.slice(0, 10)} s/d {lv.date_end.slice(0, 10)}
                </p>
                <p className="text-slate-600">{lv.reason}</p>
              </div>

              {lv.attachment_path && (
                <div>
                  <button
                    type="button"
                    onClick={() => setPreviewId(previewId === lv.id ? null : lv.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {previewId === lv.id ? 'Tutup Lampiran' : 'Lihat Lampiran Surat'}
                  </button>
                  {previewId === lv.id && (
                    <div className="mt-2 rounded-xl overflow-hidden border border-slate-200 max-h-64">
                      <ProtectedImage src={`/files/leave/${lv.id}`} alt="Lampiran" className="w-full object-contain max-h-64" />
                    </div>
                  )}
                </div>
              )}

              {lv.status === 'pending' && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <input
                    type="text"
                    placeholder="Catatan verifikasi (opsional)..."
                    value={notes[lv.id] || ''}
                    onChange={(e) => setNotes({ ...notes, [lv.id]: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleReview(lv.id, 'rejected')}
                      className="flex items-center justify-center gap-1.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100"
                    >
                      <X className="w-4 h-4" />
                      Tolak
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReview(lv.id, 'approved')}
                      className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                    >
                      <Check className="w-4 h-4" />
                      Setujui
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
