import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus, Loader2, AlertCircle } from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import PasswordInput from '../components/PasswordInput';

export default function RoleRegisterPage({
  roleEndpoint, // 'student' | 'teacher' | 'parent'
  title,
  subtitle,
  accentClass = 'bg-blue-600 hover:bg-blue-700',
  badgeClass = 'bg-blue-50 text-blue-700 border-blue-200',
  loginTo,
  redirectTo,
}) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    nis: '',
    academic_year_id: '',
    semester: '',
    major: '',
    class_id: '',
    gender: 'L',
    nip: '',
    subject_specialty: '',
    child_nis: '',
    username: '',
    registration_code: '',
    password: '',
    password_confirmation: '',
  });
  const [classes, setClasses] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (roleEndpoint === 'student') {
      api.get('/public/classes').then((res) => {
        const yrs = res.data.academic_years || [];
        const cls = res.data.classes || [];
        setAcademicYears(yrs);
        setClasses(cls);
        const active = yrs.find((y) => y.is_active) || yrs[0];
        if (active) {
          setForm((prev) => ({
            ...prev,
            academic_year_id: String(active.id),
            semester: active.semester || 'ganjil',
          }));
        }
      });
    }
  }, [roleEndpoint]);

  const majors = [...new Set(classes.map((c) => c.major).filter(Boolean))];
  const filteredClasses = classes.filter((c) => {
    if (form.academic_year_id && String(c.academic_year_id) !== String(form.academic_year_id)) return false;
    if (form.semester && c.academic_year?.semester && c.academic_year.semester !== form.semester) return false;
    if (form.major && c.major !== form.major) return false;
    return true;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone || null,
        password: form.password,
        password_confirmation: form.password_confirmation,
      };
      if (roleEndpoint === 'student') {
        payload.nis = form.nis;
        payload.class_id = form.class_id;
        payload.gender = form.gender;
      } else if (roleEndpoint === 'teacher') {
        payload.nip = form.nip || null;
        payload.subject_specialty = form.subject_specialty || null;
        payload.registration_code = form.registration_code;
      } else if (roleEndpoint === 'parent') {
        if (form.child_nis) payload.child_nis = form.child_nis;
      } else if (roleEndpoint === 'admin') {
        if (form.username) payload.username = form.username;
        payload.registration_code = form.registration_code;
      }

      await register(roleEndpoint, payload);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const errors = err.response?.data?.errors;
      const firstErr = errors ? Object.values(errors).flat()[0] : null;
      setError(firstErr || err.response?.data?.message || 'Pendaftaran gagal. Periksa data Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4 space-y-5">
      <div className="text-center space-y-2">
        <img
          src="/logo-smktb.png"
          alt="Logo SMK Tunas Bangsa"
          className="w-16 h-16 mx-auto object-contain drop-shadow-sm"
        />
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">SMK Tunas Bangsa</h2>
      </div>

      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 space-y-5">
        <Link to={loginTo} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800">
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Halaman Login
        </Link>

        <div className="space-y-1.5">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${badgeClass}`}>
            <UserPlus className="w-3 h-3" />
            Pendaftaran Akun Mandiri
          </span>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="text-xs sm:text-sm text-slate-500">{subtitle}</p>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs sm:text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Nama lengkap..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="nama@smktb.sch.id"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
            />
          </div>

          {roleEndpoint === 'student' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIS</label>
                  <input
                    type="text"
                    required
                    value={form.nis}
                    onChange={(e) => setForm({ ...form, nis: e.target.value })}
                    placeholder="2026xxxx"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Kelamin</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun Ajaran</label>
                  <select
                    required
                    value={form.academic_year_id}
                    onChange={(e) => {
                      const yr = academicYears.find((y) => String(y.id) === e.target.value);
                      setForm({
                        ...form,
                        academic_year_id: e.target.value,
                        semester: yr?.semester || form.semester,
                        class_id: '',
                      });
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">-- Tahun Ajaran --</option>
                    {academicYears.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name} {y.is_active ? '(Aktif)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                  <select
                    required
                    value={form.semester}
                    onChange={(e) => setForm({ ...form, semester: e.target.value, class_id: '' })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="ganjil">Ganjil</option>
                    <option value="genap">Genap</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jurusan</label>
                  <select
                    required
                    value={form.major}
                    onChange={(e) => setForm({ ...form, major: e.target.value, class_id: '' })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">-- Pilih Jurusan --</option>
                    {majors.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
                  <select
                    required
                    value={form.class_id}
                    onChange={(e) => {
                      const cls = classes.find((c) => String(c.id) === e.target.value);
                      setForm({
                        ...form,
                        class_id: e.target.value,
                        major: cls?.major || form.major,
                      });
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {(filteredClasses.length > 0 ? filteredClasses : classes).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          {roleEndpoint === 'teacher' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIP (Opsional)</label>
                <input
                  type="text"
                  value={form.nip}
                  onChange={(e) => setForm({ ...form, nip: e.target.value })}
                  placeholder="NIP..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mapel Diampu</label>
                <input
                  type="text"
                  value={form.subject_specialty}
                  onChange={(e) => setForm({ ...form, subject_specialty: e.target.value })}
                  placeholder="cth: Basis Data"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                />
              </div>
            </div>
          )}

          {roleEndpoint === 'parent' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                NIS Anak (Opsional — otomatis hubungkan data anak)
              </label>
              <input
                type="text"
                value={form.child_nis}
                onChange={(e) => setForm({ ...form, child_nis: e.target.value })}
                placeholder="cth: 20261003"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>
          )}

          {roleEndpoint === 'admin' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Username Admin (Opsional)</label>
              <input
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="cth: admin.tu"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">No. HP / WhatsApp (Opsional)</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="08xxxxxxxxxx"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
            />
          </div>

          {(roleEndpoint === 'teacher' || roleEndpoint === 'admin') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kode Registrasi Sekolah
              </label>
              <input
                type="text"
                required
                value={form.registration_code}
                onChange={(e) => setForm({ ...form, registration_code: e.target.value })}
                placeholder={roleEndpoint === 'admin' ? 'SMKTB-ADMIN-2026' : 'SMKTB-GURU-2026'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <PasswordInput
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min. 6 karakter"
                className="w-full px-3 py-2.5 pr-9 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Konfirmasi</label>
              <PasswordInput
                required
                minLength={6}
                value={form.password_confirmation}
                onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })}
                placeholder="Ulangi password"
                className="w-full px-3 py-2.5 pr-9 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-3 px-4 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${accentClass}`}
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Daftar & Masuk
          </button>
        </form>
      </div>
    </div>
  );
}
