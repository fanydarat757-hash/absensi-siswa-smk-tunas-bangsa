import { Link } from 'react-router-dom';
import { GraduationCap, Users, HeartHandshake, MapPin, Camera, ShieldCheck } from 'lucide-react';

export default function LandingPage() {
  const portals = [
    {
      title: 'Portal Siswa',
      desc: 'Check-in & Check-out harian dengan GPS + Selfie langsung, riwayat hadir, dan pengajuan izin/sakit.',
      to: '/siswa/login',
      icon: GraduationCap,
      color: 'bg-blue-600 text-white',
      border: 'hover:border-blue-400',
    },
    {
      title: 'Portal Guru / Wali Kelas',
      desc: 'Kelola absensi siswa per rombel, absensi manual cepat, koreksi status, verifikasi surat izin, & audit selfie.',
      to: '/guru/login',
      icon: Users,
      color: 'bg-emerald-600 text-white',
      border: 'hover:border-emerald-400',
    },
    {
      title: 'Portal Orang Tua',
      desc: 'Pantau kehadiran masuk/pulang anak secara real-time, rekap bulanan, dan notifikasi langsung.',
      to: '/ortu/login',
      icon: HeartHandshake,
      color: 'bg-amber-600 text-white',
      border: 'hover:border-amber-400',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex flex-col justify-between">
      <div className="max-w-4xl mx-auto px-4 py-10 sm:py-16 w-full">
        <div className="text-center space-y-3 mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" />
            Sistem Informasi
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            SMK Tunas Bangsa
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
            Presensi siswa berbasis Geofencing GPS, Kamera Selfie Langsung, dan Device Binding. Pilih portal sesuai peran Anda untuk masuk.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {portals.map((p) => {
            const Icon = p.icon;
            return (
              <Link
                key={p.to}
                to={p.to}
                className={`group bg-white rounded-2xl border border-slate-200 p-6 shadow-sm transition-all hover:shadow-md ${p.border} flex flex-col justify-between`}
              >
                <div>
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${p.color}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 group-hover:text-blue-700">{p.title}</h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">{p.desc}</p>
                </div>
                <div className="mt-5 text-xs font-semibold text-blue-600 group-hover:translate-x-0.5 transition-transform">
                  Masuk ke {p.title} &rarr;
                </div>
              </Link>
            );
          })}
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-center text-xs text-slate-500">
          <div className="bg-white/70 rounded-xl p-3 border border-slate-200 flex items-center justify-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600" />
            Geofencing Radius Sekolah
          </div>
          <div className="bg-white/70 rounded-xl p-3 border border-slate-200 flex items-center justify-center gap-2">
            <Camera className="w-4 h-4 text-emerald-600" />
            Live Selfie + Watermark Otomatis
          </div>
          <div className="bg-white/70 rounded-xl p-3 border border-slate-200 flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-600" />
            Anti-Titip Absen (Device Binding)
          </div>
        </div>
      </div>

      <footer className="py-4 text-center text-xs text-slate-400">
        &copy; {new Date().getFullYear()} SMK Tunas Bangsa &bull; Sistem Absensi Siswa
      </footer>
    </div>
  );
}
