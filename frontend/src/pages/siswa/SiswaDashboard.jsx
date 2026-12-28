import { useEffect, useState } from 'react';
import {
  MapPin,
  Clock,
  Camera,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  LogIn,
  LogOut as LogOutIcon,
  CalendarDays,
} from 'lucide-react';
import api from '../../lib/api';
import { getOrCreateDeviceId, haversineMeters } from '../../lib/device';
import LiveSelfieCamera from '../../components/LiveSelfieCamera';
import StatusBadge from '../../components/StatusBadge';
import GoogleMapView from '../../components/GoogleMapView';

export default function SiswaDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [coords, setCoords] = useState(null);
  const [gpsError, setGpsError] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);

  const [cameraMode, setCameraMode] = useState(null); // 'check-in' | 'check-out' | null
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success'|'error', text }

  const fetchDashboard = async () => {
    try {
      const res = await api.get('/student/dashboard');
      setData(res.data);
    } catch (err) {
      setFeedback({ type: 'error', text: 'Gagal memuat data dashboard.' });
    } finally {
      setLoading(false);
    }
  };

  const refreshGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Browser tidak mendukung Geolocation.');
      return;
    }
    setGpsLoading(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        setGpsLoading(false);
      },
      (err) => {
        setGpsError('Gagal mengambil lokasi GPS. Aktifkan lokasi akurasi tinggi.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    fetchDashboard();
    refreshGps();
  }, []);

  const handleCaptureSubmit = async (file) => {
    if (!coords) {
      setFeedback({ type: 'error', text: 'Koordinat GPS belum tersedia.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);

    const formData = new FormData();
    formData.append('latitude', coords.latitude);
    formData.append('longitude', coords.longitude);
    formData.append('gps_accuracy', coords.accuracy);
    formData.append('device_id', getOrCreateDeviceId());
    formData.append('selfie', file);

    try {
      const endpoint = cameraMode === 'check-out' ? '/student/check-out' : '/student/check-in';
      const res = await api.post(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFeedback({ type: 'success', text: res.data.message });
      setCameraMode(null);
      await fetchDashboard();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Gagal mengirim absensi.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-center text-sm text-slate-500">Memuat dashboard siswa...</div>;
  }

  const setting = data?.school_setting;
  const todayAtt = data?.today_attendance;
  const distance =
    coords && setting
      ? haversineMeters(coords.latitude, coords.longitude, setting.latitude, setting.longitude)
      : null;
  const insideRadius = distance !== null && setting ? distance <= setting.radius_meters : false;
  const accuracyOk = coords && setting ? coords.accuracy <= setting.max_gps_accuracy_meters : false;

  const gpsReady = Boolean(coords) && insideRadius && accuracyOk;
  const gpsBlockReason = !coords
    ? 'Menunggu koordinat GPS terdeteksi...'
    : !accuracyOk
      ? `Akurasi GPS masih lemah (±${Math.round(coords.accuracy)} m). Maksimal ${setting?.max_gps_accuracy_meters} m.`
      : !insideRadius
        ? `Anda berada di luar radius sekolah (${distance} m dari batas ${setting?.radius_meters} m).`
        : '';

  const canCheckIn = !todayAtt?.check_in_at && !data?.holiday;
  const canCheckOut = Boolean(todayAtt?.check_in_at) && !todayAtt?.check_out_at && !data?.holiday;

  return (
    <div className="space-y-4">
      {/* Student Identity & Server Time */}
      <div className="bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-2xl p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-blue-100">NIS: {data?.student?.nis} &bull; {data?.student?.class_name}</p>
            <h2 className="text-lg font-bold mt-0.5">{data?.student?.name}</h2>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-white/15 text-[11px] font-medium">
            {setting?.check_in_time?.slice(0, 5)} - {setting?.check_out_time?.slice(0, 5)}
          </span>
        </div>
        <div className="mt-3 pt-3 border-t border-white/15 flex items-center justify-between text-xs text-blue-100">
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Server: {data?.server_time_formatted}
          </span>
          <span>Radius: {setting?.radius_meters} m</span>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {data?.holiday && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm">
          <strong>Hari Libur:</strong> {data.holiday.name}. Absensi hari ini tidak aktif.
        </div>
      )}

      {/* GPS Status Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-blue-600" />
            Status GPS & Geofence
          </span>
          <button
            type="button"
            onClick={refreshGps}
            disabled={gpsLoading}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
            Perbarui GPS
          </button>
        </div>

        {gpsError ? (
          <p className="text-xs text-rose-600">{gpsError}</p>
        ) : coords ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-50 rounded-xl p-2.5">
                <p className="text-slate-500">Jarak ke Sekolah</p>
                <p className={`text-sm font-bold mt-0.5 ${insideRadius ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {distance} meter {insideRadius ? '(Dalam Radius)' : '(Di Luar Radius)'}
                </p>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5">
                <p className="text-slate-500">Akurasi GPS</p>
                <p className={`text-sm font-bold mt-0.5 ${accuracyOk ? 'text-emerald-600' : 'text-amber-600'}`}>
                  &plusmn;{Math.round(coords.accuracy)} m {accuracyOk ? '(Baik)' : '(Lemah >50m)'}
                </p>
              </div>
            </div>
            <GoogleMapView
              latitude={coords.latitude}
              longitude={coords.longitude}
              label="Lokasi Anda"
              zoom={18}
              heightClass="h-48"
            />
          </div>
        ) : (
          <p className="text-xs text-slate-500">Mengambil koordinat GPS...</p>
        )}
      </div>

      {/* Camera Capture Panel OR Large Thumb-Friendly CTA */}
      {cameraMode ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Camera className="w-4 h-4 text-blue-600" />
            {cameraMode === 'check-in' ? 'Selfie Check-in Masuk' : 'Selfie Check-out Pulang'}
          </h3>
          {submitting ? (
            <div className="py-10 text-center text-sm text-slate-500">Mengunggah foto & memverifikasi GPS...</div>
          ) : (
            <LiveSelfieCamera
              studentName={data?.student?.name}
              studentNis={data?.student?.nis}
              coords={coords}
              serverTimeText={data?.server_time_formatted}
              onCapture={handleCaptureSubmit}
              onCancel={() => setCameraMode(null)}
            />
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Kehadiran Hari Ini</span>
            {todayAtt ? <StatusBadge status={todayAtt.status} /> : <span className="text-xs text-slate-400">Belum Absen</span>}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-slate-500">Jam Masuk</p>
              <p className="text-base font-bold text-slate-900 mt-0.5">
                {todayAtt?.check_in_at ? new Date(todayAtt.check_in_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
              </p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-slate-500">Jam Pulang</p>
              <p className="text-base font-bold text-slate-900 mt-0.5">
                {todayAtt?.check_out_at ? new Date(todayAtt.check_out_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
              </p>
            </div>
          </div>

          {(canCheckIn || canCheckOut) && !gpsReady && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{gpsBlockReason}</span>
            </div>
          )}

          {canCheckIn && (
            <button
              type="button"
              disabled={!gpsReady}
              onClick={() => setCameraMode('check-in')}
              className="w-full py-4 px-5 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold text-base flex items-center justify-center gap-2.5 shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <LogIn className="w-5 h-5" />
              CHECK-IN SEKARANG (GPS + SELFIE)
            </button>
          )}

          {canCheckOut && (
            <button
              type="button"
              disabled={!gpsReady}
              onClick={() => setCameraMode('check-out')}
              className="w-full py-4 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-base flex items-center justify-center gap-2.5 shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <LogOutIcon className="w-5 h-5" />
              CHECK-OUT PULANG (GPS + SELFIE)
            </button>
          )}

          {todayAtt?.check_in_at && todayAtt?.check_out_at && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs text-center font-medium">
              Absensi hari ini telah lengkap. Terima kasih!
            </div>
          )}
        </div>
      )}

      {/* Monthly Summary */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Ringkasan Bulan Ini</h3>
        <div className="grid grid-cols-5 gap-1.5 text-center">
          {[
            { label: 'Hadir', val: data?.monthly_summary?.hadir ?? 0, cls: 'text-emerald-600 bg-emerald-50' },
            { label: 'Telat', val: data?.monthly_summary?.terlambat ?? 0, cls: 'text-amber-600 bg-amber-50' },
            { label: 'Izin', val: data?.monthly_summary?.izin ?? 0, cls: 'text-sky-600 bg-sky-50' },
            { label: 'Sakit', val: data?.monthly_summary?.sakit ?? 0, cls: 'text-indigo-600 bg-indigo-50' },
            { label: 'Alpha', val: data?.monthly_summary?.alpha ?? 0, cls: 'text-rose-600 bg-rose-50' },
          ].map((s) => (
            <div key={s.label} className={`rounded-xl p-2 ${s.cls}`}>
              <p className="text-base font-extrabold">{s.val}</p>
              <p className="text-[10px] font-semibold">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Today's Schedule */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <CalendarDays className="w-4 h-4 text-blue-600" />
          Jadwal Pelajaran Hari Ini
        </h3>
        {data?.schedules?.length ? (
          <div className="space-y-2">
            {data.schedules.map((sch) => (
              <div key={sch.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{sch.subject_name}</p>
                  <p className="text-slate-500">{sch.teacher?.user?.name}</p>
                </div>
                <span className="font-mono text-slate-600">
                  {sch.start_time.slice(0, 5)} - {sch.end_time.slice(0, 5)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">Tidak ada jadwal pelajaran hari ini.</p>
        )}
      </div>
    </div>
  );
}
