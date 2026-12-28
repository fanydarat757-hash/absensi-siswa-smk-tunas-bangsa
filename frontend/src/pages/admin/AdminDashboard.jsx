import { useEffect, useState } from 'react';
import { Users, GraduationCap, School, AlertOctagon, History } from 'lucide-react';
import api from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-10 text-center text-xs text-slate-500">Memuat dashboard Admin/TU...</div>;
  }

  const s = data?.stats || {};

  return (
    <div className="space-y-6">
      {/* Multi-column Stat Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Siswa</span>
            <GraduationCap className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{s.total_students ?? 0}</p>
          <p className="text-[11px] text-slate-400 mt-1">{s.total_classes ?? 0} Rombel aktif</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Hadir & Telat Hari Ini</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">{(s.hadir ?? 0) + (s.terlambat ?? 0)}</p>
          <p className="text-[11px] text-slate-400 mt-1">Telat: {s.terlambat ?? 0} siswa</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Izin / Sakit / Alpha</span>
            <School className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">
            {(s.izin ?? 0) + (s.sakit ?? 0) + (s.alpha ?? 0)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Belum absen: {s.belum_absen ?? 0}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Anomali Terdeteksi</span>
            <AlertOctagon className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-extrabold text-rose-600 mt-1">{data?.anomalies?.length ?? 0}</p>
          <p className="text-[11px] text-slate-400 mt-1">3x Alpha / Telat berulang</p>
        </div>
      </div>

      {/* Anomaly Monitoring */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <AlertOctagon className="w-5 h-5 text-rose-600" />
          Monitoring Anomali Kehadiran Siswa (14 Hari Terakhir)
        </h2>

        {!data?.anomalies?.length ? (
          <p className="text-xs text-slate-400 py-4">Tidak ada anomali siswa yang terdeteksi saat ini.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.anomalies.map((a) => (
              <div
                key={a.student_id}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  a.severity === 'high' ? 'bg-rose-50 border-rose-200' : 'bg-amber-50 border-amber-200'
                }`}
              >
                <div>
                  <p className="font-bold text-sm text-slate-900">{a.name}</p>
                  <p className="text-xs text-slate-600">
                    NIS: {a.nis} &bull; {a.class_name}
                  </p>
                  <p className={`text-xs font-semibold mt-1 ${a.severity === 'high' ? 'text-rose-700' : 'text-amber-700'}`}>
                    {a.reason}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                    a.severity === 'high' ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'
                  }`}
                >
                  {a.severity === 'high' ? 'Kritis' : 'Peringatan'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Attendance Audit Logs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <History className="w-5 h-5 text-slate-700" />
          Log Perubahan Status Absensi Terbaru
        </h2>
        <div className="space-y-2">
          {data?.recent_logs?.map((log) => (
            <div key={log.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 text-xs">
              <div>
                <p className="font-semibold text-slate-900">
                  {log.attendance?.student?.user?.name || 'Siswa'} &bull;{' '}
                  <span className="text-slate-500 font-normal">Diubah oleh {log.changer?.name}</span>
                </p>
                <p className="text-slate-500 mt-0.5">{log.reason}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {log.old_status && <StatusBadge status={log.old_status} />}
                <span className="text-slate-400">&rarr;</span>
                <StatusBadge status={log.new_status} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
