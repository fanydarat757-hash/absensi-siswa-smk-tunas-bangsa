import { useEffect, useState } from 'react';
import { Bell, CheckCheck, UserCheck } from 'lucide-react';
import api from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';

export default function OrtuDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = () => {
    api
      .get('/parent/dashboard')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
    const timer = setInterval(loadDashboard, 15000); // real-time polling every 15s
    return () => clearInterval(timer);
  }, []);

  const markAllRead = async () => {
    await api.post('/parent/notifications/read-all');
    loadDashboard();
  };

  if (loading) {
    return <div className="p-6 text-center text-xs text-slate-500">Memuat data anak...</div>;
  }

  return (
    <div className="space-y-4">
      {data?.children?.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
          Belum ada data siswa yang terhubung ke akun orang tua ini. Hubungi Admin/TU.
        </div>
      ) : (
        data?.children?.map((child) => {
          const att = child.today_attendance;
          return (
            <div key={child.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-sm text-slate-900">{child.name}</h2>
                    <p className="text-xs text-slate-500">
                      {child.class_name} &bull; NIS: {child.nis}
                    </p>
                  </div>
                </div>
                {att ? <StatusBadge status={att.status} /> : <span className="text-xs text-slate-400">Belum Absen</span>}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-slate-500">Check-in Sekolah</p>
                  <p className="text-base font-bold text-slate-900 mt-0.5">
                    {att?.check_in_at
                      ? new Date(att.check_in_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                      : '--:--'}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-slate-500">Check-out Pulang</p>
                  <p className="text-base font-bold text-slate-900 mt-0.5">
                    {att?.check_out_at
                      ? new Date(att.check_out_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                      : '--:--'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1 text-center text-[10px]">
                <div className="bg-emerald-50 text-emerald-700 rounded-lg p-1.5 font-semibold">
                  Hadir: {child.monthly_summary.hadir}
                </div>
                <div className="bg-amber-50 text-amber-700 rounded-lg p-1.5 font-semibold">
                  Telat: {child.monthly_summary.terlambat}
                </div>
                <div className="bg-sky-50 text-sky-700 rounded-lg p-1.5 font-semibold">
                  Izin: {child.monthly_summary.izin}
                </div>
                <div className="bg-indigo-50 text-indigo-700 rounded-lg p-1.5 font-semibold">
                  Sakit: {child.monthly_summary.sakit}
                </div>
                <div className="bg-rose-50 text-rose-700 rounded-lg p-1.5 font-semibold">
                  Alpha: {child.monthly_summary.alpha}
                </div>
              </div>
            </div>
          );
        })
      )}

      {/* Real-Time Notifications */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Bell className="w-4 h-4 text-amber-600" />
            Notifikasi Real-Time ({data?.unread_count ?? 0})
          </h3>
          {data?.unread_count > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Tandai Dibaca
            </button>
          )}
        </div>

        {!data?.notifications?.length ? (
          <p className="text-xs text-slate-400 py-3 text-center">Belum ada notifikasi.</p>
        ) : (
          <div className="space-y-2">
            {data.notifications.map((n) => (
              <div
                key={n.id}
                className={`p-3 rounded-xl border text-xs ${
                  n.is_read ? 'bg-slate-50 border-slate-200' : 'bg-amber-50/70 border-amber-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{n.title}</span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(n.created_at).toLocaleString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-slate-600 mt-1">{n.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
