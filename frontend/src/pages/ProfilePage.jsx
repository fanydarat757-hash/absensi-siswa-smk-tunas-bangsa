import { useEffect, useState } from 'react';
import { UserCog, Save, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import PasswordInput from '../components/PasswordInput';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [classes, setClasses] = useState([]);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    username: '',
    nis: '',
    nisn: '',
    class_id: '',
    gender: 'L',
    nip: '',
    subject_specialty: '',
    child_nis: '',
    password: '',
    password_confirmation: '',
  });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (user?.role === 'student') {
      api.get('/public/classes').then((res) => setClasses(res.data.classes || []));
    }
  }, [user?.role]);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      username: user.username || '',
      nis: user.student?.nis || '',
      nisn: user.student?.nisn || '',
      class_id: user.student?.class_id ? String(user.student.class_id) : '',
      gender: user.student?.gender || 'L',
      nip: user.teacher?.nip || '',
      subject_specialty: user.teacher?.subject_specialty || '',
    }));
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone || null,
      };

      if (form.password) {
        payload.password = form.password;
        payload.password_confirmation = form.password_confirmation;
      }

      if (user?.role === 'student') {
        payload.nis = form.nis;
        payload.nisn = form.nisn || null;
        payload.class_id = form.class_id;
        payload.gender = form.gender;
      } else if (user?.role === 'teacher') {
        payload.nip = form.nip || null;
        payload.subject_specialty = form.subject_specialty || null;
      } else if (user?.role === 'admin') {
        payload.username = form.username || null;
      } else if (user?.role === 'parent' && form.child_nis) {
        payload.child_nis = form.child_nis.trim();
      }

      const res = await updateProfile(payload);
      setForm((prev) => ({ ...prev, child_nis: '', password: '', password_confirmation: '' }));
      setFeedback({ type: 'success', text: res.message || 'Profil berhasil diperbarui.' });
    } catch (err) {
      const errors = err.response?.data?.errors;
      const firstErr = errors ? Object.values(errors).flat()[0] : null;
      setFeedback({
        type: 'error',
        text: firstErr || err.response?.data?.message || 'Gagal memperbarui profil.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <UserCog className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Edit Profil Saya</h2>
            <p className="text-xs text-slate-500">{user?.role_display} &bull; Perbarui data akun & kata sandi</p>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs sm:text-sm flex items-start gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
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
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">No. HP / WhatsApp</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          {user?.role === 'student' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIS</label>
                  <input
                    type="text"
                    required
                    value={form.nis}
                    onChange={(e) => setForm({ ...form, nis: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NISN (Opsional)</label>
                  <input
                    type="text"
                    value={form.nisn}
                    onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
                  <select
                    required
                    value={form.class_id}
                    onChange={(e) => setForm({ ...form, class_id: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Kelamin</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {user?.role === 'teacher' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIP</label>
                <input
                  type="text"
                  value={form.nip}
                  onChange={(e) => setForm({ ...form, nip: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bidang Mapel</label>
                <input
                  type="text"
                  value={form.subject_specialty}
                  onChange={(e) => setForm({ ...form, subject_specialty: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>
            </div>
          )}

          {user?.role === 'admin' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Username Admin</label>
              <input
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>
          )}

          {user?.role === 'parent' && (
            <div className="space-y-2">
              {user.children?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-1">Anak Terhubung:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {user.children.map((ch) => (
                      <span
                        key={ch.id}
                        className="inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold"
                      >
                        {ch.name} ({ch.nis} &bull; {ch.class_name})
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hubungkan NIS Anak Baru (Opsional)
                </label>
                <input
                  type="text"
                  value={form.child_nis}
                  onChange={(e) => setForm({ ...form, child_nis: e.target.value })}
                  placeholder="Masukkan NIS siswa, cth: 20260002"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 mb-2">Ganti Password (kosongkan jika tidak ingin mengubah)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <PasswordInput
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Password baru (min. 6)"
              />
              <PasswordInput
                minLength={6}
                value={form.password_confirmation}
                onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })}
                placeholder="Konfirmasi password baru"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </form>
      </div>
    </div>
  );
}
