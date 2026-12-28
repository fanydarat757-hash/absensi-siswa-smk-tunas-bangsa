import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import api from '../../lib/api';
import GuruSelfieAudit from '../guru/GuruSelfieAudit';

export default function AdminAuditRecap() {
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [recap, setRecap] = useState(null);

  useEffect(() => {
    api.get('/admin/classes').then((res) => {
      const cls = res.data.items || [];
      setClasses(cls);
      if (cls.length) setClassId(String(cls[0].id));
    });
  }, []);

  useEffect(() => {
    if (!classId) return;
    api.get(`/admin/recap?class_id=${classId}&month=${month}`).then((res) => setRecap(res.data));
  }, [classId, month]);

  const handleExport = async (format) => {
    const res = await api.get(`/admin/recap/export?class_id=${classId}&month=${month}&format=${format}`, {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-absensi-${month}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Rekap & Export Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Rekap Bulanan & Ekspor Siap Cetak</h2>
            <p className="text-xs text-slate-500">Unduh laporan kehadiran bulanan siswa per kelas dalam format PDF atau XLSX.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
            />
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor PDF
            </button>
            <button
              type="button"
              onClick={() => handleExport('xlsx')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor XLSX
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2.5 px-3">No</th>
                <th className="py-2.5 px-3">NIS</th>
                <th className="py-2.5 px-3">Nama Siswa</th>
                <th className="py-2.5 px-3 text-center">Hadir</th>
                <th className="py-2.5 px-3 text-center">Telat</th>
                <th className="py-2.5 px-3 text-center">Izin</th>
                <th className="py-2.5 px-3 text-center">Sakit</th>
                <th className="py-2.5 px-3 text-center">Alpha</th>
                <th className="py-2.5 px-3 text-right">% Hadir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recap?.rows?.map((r) => (
                <tr key={r.student_id}>
                  <td className="py-2.5 px-3 text-slate-500">{r.no}</td>
                  <td className="py-2.5 px-3 font-mono text-xs">{r.nis}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{r.name}</td>
                  <td className="py-2.5 px-3 text-center text-emerald-700 font-semibold">{r.hadir}</td>
                  <td className="py-2.5 px-3 text-center text-amber-700 font-semibold">{r.terlambat}</td>
                  <td className="py-2.5 px-3 text-center text-sky-700 font-semibold">{r.izin}</td>
                  <td className="py-2.5 px-3 text-center text-indigo-700 font-semibold">{r.sakit}</td>
                  <td className="py-2.5 px-3 text-center text-rose-700 font-semibold">{r.alpha}</td>
                  <td className="py-2.5 px-3 text-right font-bold">{r.present_rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Galeri Audit Foto Selfie */}
      <GuruSelfieAudit endpoint="/admin/selfie-audit" />
    </div>
  );
}
