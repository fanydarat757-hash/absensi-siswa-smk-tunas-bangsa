import { useEffect, useState } from 'react';
import { MapPin, AlertTriangle } from 'lucide-react';
import api from '../../lib/api';
import ProtectedImage from '../../components/ProtectedImage';
import StatusBadge from '../../components/StatusBadge';

export default function GuruSelfieAudit({ endpoint = '/teacher/selfie-audit' }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [photoTypeMap, setPhotoTypeMap] = useState({});

  useEffect(() => {
    setLoading(true);
    api
      .get(`${endpoint}?date=${date}`)
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, [date, endpoint]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Galeri Audit Foto Selfie Siswa</h2>
          <p className="text-xs text-slate-500">
            Kartu berwarna kuning menandakan jarak mendekati batas luar radius (&ge; {data?.near_threshold ?? '-'} m dari maksimal {data?.radius_meters ?? '-'} m).
          </p>
        </div>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
        />
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-500">Memuat galeri audit...</div>
      ) : !data?.items?.length ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
          Belum ada foto selfie pada tanggal ini.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {data.items.map((item) => {
            const photoType = photoTypeMap[item.id] === 'out' && item.has_check_out_selfie ? 'out' : 'in';
            return (
            <div
              key={item.id}
              className={`rounded-2xl border overflow-hidden flex flex-col transition ${
                item.near_boundary
                  ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-300'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="relative aspect-[3/4] bg-slate-900">
                <ProtectedImage
                  src={`/files/selfie/${item.id}/${photoType}`}
                  alt={item.student_name}
                  className="w-full h-full object-cover"
                />
                {item.near_boundary && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-900 text-[10px] font-bold shadow">
                    <AlertTriangle className="w-3 h-3" />
                    Batas Radius
                  </span>
                )}
                {item.has_check_out_selfie && (
                  <div className="absolute bottom-2 right-2 flex rounded-lg overflow-hidden border border-white/30 bg-slate-900/75 text-[10px] font-bold text-white">
                    <button
                      type="button"
                      onClick={() => setPhotoTypeMap({ ...photoTypeMap, [item.id]: 'in' })}
                      className={`px-2 py-1 ${photoType === 'in' ? 'bg-blue-600' : 'hover:bg-white/10'}`}
                    >
                      Masuk
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoTypeMap({ ...photoTypeMap, [item.id]: 'out' })}
                      className={`px-2 py-1 ${photoType === 'out' ? 'bg-emerald-600' : 'hover:bg-white/10'}`}
                    >
                      Pulang
                    </button>
                  </div>
                )}
              </div>

              <div className="p-3 space-y-1">
                <div className="flex items-start justify-between gap-1">
                  <p className="font-bold text-xs text-slate-900 truncate">{item.student_name}</p>
                  <StatusBadge status={item.status} />
                </div>
                <p className="text-[11px] text-slate-500">
                  {item.class_name} &bull; {photoType === 'out' ? `Pulang ${item.check_out_at}` : `Masuk ${item.check_in_at}`}
                </p>
                <p className="text-[11px] font-semibold text-slate-700 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-blue-600" />
                  Jarak: {item.distance_meters ?? '-'} m (Akurasi: {Math.round(item.gps_accuracy || 0)} m)
                </p>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
