import { useEffect, useState } from 'react';
import { Smartphone, Trash2, Plus, Pencil, X, Search, Upload, Download } from 'lucide-react';
import api from '../../lib/api';
import PasswordInput from '../../components/PasswordInput';

const TABS = [
  { id: 'students', label: 'Siswa' },
  { id: 'teachers', label: 'Guru' },
  { id: 'classes', label: 'Kelas' },
  { id: 'academic-years', label: 'Tahun Ajaran' },
  { id: 'schedules', label: 'Jadwal' },
  { id: 'holidays', label: 'Hari Libur' },
  { id: 'parents', label: 'Orang Tua' },
];

export default function AdminMasterData() {
  const [tab, setTab] = useState('students');
  const [items, setItems] = useState([]);
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [years, setYears] = useState([]);
  const [parents, setParents] = useState([]);
  const [toast, setToast] = useState('');
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClassId, setFilterClassId] = useState('');
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);

  const loadTab = async (activeTab) => {
    const res = await api.get(`/admin/${activeTab}`);
    setItems(res.data.items || []);
  };

  const loadRefs = async () => {
    const [c, t, y, p] = await Promise.all([
      api.get('/admin/classes'),
      api.get('/admin/teachers'),
      api.get('/admin/academic-years'),
      api.get('/admin/parents'),
    ]);
    setClasses(c.data.items || []);
    setTeachers(t.data.items || []);
    setYears(y.data.items || []);
    setParents(p.data.items || []);
  };

  useEffect(() => {
    loadRefs();
  }, []);

  useEffect(() => {
    const activeYear = years.find((y) => y.is_active) || years[0];
    if (tab === 'students' && activeYear) {
      setForm({
        academic_year_id: String(activeYear.id),
        semester: activeYear.semester || 'ganjil',
      });
    } else {
      setForm({});
    }
    setEditingId(null);
    setSearchQuery('');
    setFilterClassId('');
    loadTab(tab);
  }, [tab]);

  const filteredItems = items.filter((item) => {
    if (tab === 'students' && filterClassId && String(item.class_id) !== String(filterClassId)) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const text = [
      item.user?.name,
      item.user?.email,
      item.name,
      item.email,
      item.nis,
      item.nip,
      item.subject_name,
      item.school_class?.name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return text.includes(q);
  });

  const studentMajors = [...new Set(classes.map((c) => c.major).filter(Boolean))];
  const filteredStudentClasses = classes.filter((c) => {
    if (form.academic_year_id && String(c.academic_year_id) !== String(form.academic_year_id)) return false;
    if (form.semester && c.academic_year?.semester && c.academic_year.semester !== form.semester) return false;
    if (form.major && c.major !== form.major) return false;
    return true;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setToast('');
    try {
      const res = editingId
        ? await api.put(`/admin/${tab}/${editingId}`, form)
        : await api.post(`/admin/${tab}`, form);
      setToast(res.data.message || 'Data berhasil disimpan.');
      setForm({});
      setEditingId(null);
      await Promise.all([loadTab(tab), loadRefs()]);
    } catch (err) {
      setToast(err.response?.data?.message || 'Gagal menyimpan data.');
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    if (tab === 'students') {
      const cls = classes.find((c) => String(c.id) === String(item.class_id));
      setForm({
        name: item.user?.name || '',
        email: item.user?.email || '',
        nis: item.nis || '',
        academic_year_id: cls?.academic_year_id ? String(cls.academic_year_id) : '',
        semester: cls?.academic_year?.semester || 'ganjil',
        major: cls?.major || '',
        class_id: item.class_id ? String(item.class_id) : '',
        parent_id: item.parent_id ? String(item.parent_id) : '',
        gender: item.gender || 'L',
        password: '',
      });
    } else if (tab === 'teachers') {
      setForm({
        name: item.user?.name || '',
        email: item.user?.email || '',
        nip: item.nip || '',
        subject_specialty: item.subject_specialty || '',
        password: '',
      });
    } else if (tab === 'classes') {
      setForm({
        name: item.name || '',
        grade_level: item.grade_level || 'XI',
        major: item.major || '',
        academic_year_id: item.academic_year_id ? String(item.academic_year_id) : '',
        homeroom_teacher_id: item.homeroom_teacher_id ? String(item.homeroom_teacher_id) : '',
      });
    } else if (tab === 'academic-years') {
      setForm({
        name: item.name || '',
        semester: item.semester || 'ganjil',
        start_date: item.start_date?.slice(0, 10) || '',
        end_date: item.end_date?.slice(0, 10) || '',
        is_active: Boolean(item.is_active),
      });
    } else if (tab === 'parents') {
      setForm({
        name: item.name || '',
        email: item.email || '',
        phone: item.phone || '',
        password: '',
      });
    } else if (tab === 'schedules') {
      setForm({
        academic_year_id: item.academic_year_id ? String(item.academic_year_id) : '',
        class_id: item.class_id ? String(item.class_id) : '',
        teacher_id: item.teacher_id ? String(item.teacher_id) : '',
        subject_name: item.subject_name || '',
        day_of_week: item.day_of_week ? String(item.day_of_week) : '1',
        start_time: item.start_time?.slice(0, 5) || '07:00',
        end_time: item.end_time?.slice(0, 5) || '09:00',
      });
    } else if (tab === 'holidays') {
      setForm({
        date: item.date?.slice(0, 10) || '',
        name: item.name || '',
        description: item.description || '',
      });
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Hapus data ini?')) return;
    await api.delete(`/admin/${tab}/${id}`);
    setToast('Data dihapus.');
    loadTab(tab);
  };

  const handleResetDevice = async (studentId) => {
    const res = await api.post(`/admin/students/${studentId}/reset-device`);
    setToast(res.data.message);
    loadTab('students');
  };

  const handleDownloadTemplate = async () => {
    const res = await api.get('/admin/students/import-template', { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template-import-siswa.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportStudents = async (e) => {
    e.preventDefault();
    if (!importFile) return;
    setImporting(true);
    setToast('');
    const fd = new FormData();
    fd.append('file', importFile);
    try {
      const res = await api.post('/admin/students/import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setToast(res.data.message);
      setImportFile(null);
      await Promise.all([loadTab('students'), loadRefs()]);
    } catch (err) {
      setToast(err.response?.data?.message || 'Gagal mengimpor file siswa.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Master Data Sekolah</h2>
        <p className="text-xs text-slate-500">Kelola siswa, guru, rombel, jadwal, hari libur, dan reset device binding.</p>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition ${tab === t.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium">{toast}</div>
      )}

      {/* Quick Create / Edit Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            {editingId ? <Pencil className="w-4 h-4 text-blue-600" /> : <Plus className="w-4 h-4" />}
            {editingId ? 'Edit' : 'Tambah'} {TABS.find((t) => t.id === tab)?.label}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm({});
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              <X className="w-3.5 h-3.5" />
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          {tab === 'students' && (
            <>
              <input required placeholder="Nama Lengkap" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <input required type="email" placeholder="Email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <input required placeholder="NIS" value={form.nis || ''} onChange={(e) => setForm({ ...form, nis: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <select
                value={form.academic_year_id || ''}
                onChange={(e) => {
                  const yr = years.find((y) => String(y.id) === e.target.value);
                  setForm({
                    ...form,
                    academic_year_id: e.target.value,
                    semester: yr?.semester || form.semester || 'ganjil',
                    class_id: '',
                  });
                }}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">-- Tahun Ajaran --</option>
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name} {y.is_active ? '(Aktif)' : ''}
                  </option>
                ))}
              </select>
              <select
                value={form.semester || 'ganjil'}
                onChange={(e) => setForm({ ...form, semester: e.target.value, class_id: '' })}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="ganjil">Semester Ganjil</option>
                <option value="genap">Semester Genap</option>
              </select>
              <select
                value={form.major || ''}
                onChange={(e) => setForm({ ...form, major: e.target.value, class_id: '' })}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">-- Semua Jurusan --</option>
                {studentMajors.map((m) => (
                  <option key={m} value={m}>
                    Jurusan {m}
                  </option>
                ))}
              </select>
              <select
                required
                value={form.class_id || ''}
                onChange={(e) => {
                  const cls = classes.find((c) => String(c.id) === e.target.value);
                  setForm({
                    ...form,
                    class_id: e.target.value,
                    major: cls?.major || form.major || '',
                  });
                }}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">-- Pilih Kelas --</option>
                {(filteredStudentClasses.length > 0 ? filteredStudentClasses : classes).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select value={form.parent_id || ''} onChange={(e) => setForm({ ...form, parent_id: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="">-- Orang Tua (Opsional) --</option>
                {parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select required value={form.gender || 'L'} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
              <PasswordInput required={!editingId} minLength={6} placeholder={editingId ? 'Password baru (opsional)' : 'Password (min 6)'} value={form.password || ''} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-300 text-xs" />
            </>
          )}

          {tab === 'teachers' && (
            <>
              <input required placeholder="Nama Guru" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <input required type="email" placeholder="Email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <input placeholder="NIP" value={form.nip || ''} onChange={(e) => setForm({ ...form, nip: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <input placeholder="Bidang Mapel" value={form.subject_specialty || ''} onChange={(e) => setForm({ ...form, subject_specialty: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <PasswordInput required={!editingId} minLength={6} placeholder={editingId ? 'Password baru (opsional)' : 'Password (min 6)'} value={form.password || ''} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-300 text-xs" />
            </>
          )}

          {tab === 'classes' && (
            <>
              <input required placeholder="Nama Kelas (cth: XII RPL 1)" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <select required value={form.grade_level || 'XI'} onChange={(e) => setForm({ ...form, grade_level: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="X">Tingkat X</option>
                <option value="XI">Tingkat XI</option>
                <option value="XII">Tingkat XII</option>
              </select>
              <input required placeholder="Jurusan (RPL/TKJ)" value={form.major || ''} onChange={(e) => setForm({ ...form, major: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <select required value={form.academic_year_id || ''} onChange={(e) => setForm({ ...form, academic_year_id: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="">-- Tahun Ajaran --</option>
                {years.map((y) => <option key={y.id} value={y.id}>{y.name} ({y.semester})</option>)}
              </select>
              <select value={form.homeroom_teacher_id || ''} onChange={(e) => setForm({ ...form, homeroom_teacher_id: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="">-- Wali Kelas --</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.user?.name}</option>)}
              </select>
            </>
          )}

          {tab === 'academic-years' && (
            <>
              <input required placeholder="Tahun (cth: 2026/2027)" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <select required value={form.semester || 'ganjil'} onChange={(e) => setForm({ ...form, semester: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="ganjil">Ganjil</option>
                <option value="genap">Genap</option>
              </select>
              <input required type="date" value={form.start_date || ''} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <input required type="date" value={form.end_date || ''} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
            </>
          )}

          {tab === 'schedules' && (
            <>
              <select required value={form.academic_year_id || ''} onChange={(e) => setForm({ ...form, academic_year_id: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="">-- Tahun Ajaran --</option>
                {years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
              </select>
              <select required value={form.class_id || ''} onChange={(e) => setForm({ ...form, class_id: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="">-- Kelas --</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select required value={form.teacher_id || ''} onChange={(e) => setForm({ ...form, teacher_id: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="">-- Guru --</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.user?.name}</option>)}
              </select>
              <input required placeholder="Mata Pelajaran" value={form.subject_name || ''} onChange={(e) => setForm({ ...form, subject_name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <select required value={form.day_of_week || '1'} onChange={(e) => setForm({ ...form, day_of_week: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="1">Senin</option>
                <option value="2">Selasa</option>
                <option value="3">Rabu</option>
                <option value="4">Kamis</option>
                <option value="5">Jumat</option>
              </select>
              <input required type="time" value={form.start_time || '07:00'} onChange={(e) => setForm({ ...form, start_time: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <input required type="time" value={form.end_time || '09:00'} onChange={(e) => setForm({ ...form, end_time: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
            </>
          )}

          {tab === 'holidays' && (
            <>
              <input required type="date" value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <input required placeholder="Nama Hari Libur" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <input placeholder="Keterangan" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
            </>
          )}

          {tab === 'parents' && (
            <>
              <input required placeholder="Nama Orang Tua" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <input required type="email" placeholder="Email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <input placeholder="No HP" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300" />
              <PasswordInput required={!editingId} minLength={6} placeholder={editingId ? 'Password baru (opsional)' : 'Password (min 6)'} value={form.password || ''} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-300 text-xs" />
            </>
          )}
        </div>

        <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800">
          Simpan Data
        </button>
      </form>

      {tab === 'students' && (
        <form onSubmit={handleImportStudents} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Upload className="w-4 h-4 text-emerald-600" />
              Import Siswa Massal (XLSX / CSV)
            </h3>
            <p className="text-[11px] text-slate-500">
              Kolom wajib: <code>nis, name, email, class_name</code> (opsional: <code>gender, phone, password</code>).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              Template XLSX
            </button>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => setImportFile(e.target.files?.[0] || null)}
              className="text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold"
            />
            <button
              type="submit"
              disabled={!importFile || importing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {importing ? 'Mengimpor...' : 'Import'}
            </button>
          </div>
        </form>
      )}

      {/* Data List (Responsive Cards on Mobile, Table on Desktop) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, NIS, NIP, email, atau mapel..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>
          {tab === 'students' && (
            <select
              value={filterClassId}
              onChange={(e) => setFilterClassId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-medium"
            >
              <option value="">Semua Kelas ({items.length})</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="md:hidden space-y-2.5">
          {filteredItems.map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 truncate">
                  {item.user?.name || item.name || item.subject_name}
                </p>
                <p className="text-slate-500 truncate">
                  {item.nis ? `NIS: ${item.nis} • ${item.school_class?.name}` : item.email || item.date?.slice(0, 10) || item.major || ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button type="button" onClick={() => startEdit(item)} className="p-1.5 rounded-lg text-blue-600 bg-blue-50">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                {tab === 'students' && item.device_id && (
                  <button type="button" onClick={() => handleResetDevice(item.id)} className="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 font-semibold">
                    Reset HP
                  </button>
                )}
                <button type="button" onClick={() => handleDelete(item.id)} className="p-1.5 rounded-lg text-rose-600 bg-rose-50">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">Nama / Judul</th>
                <th className="py-2.5 px-3">Detail</th>
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 px-3 font-mono text-xs text-slate-500">#{item.id}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">
                    {item.user?.name || item.name || item.subject_name}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600">
                    {tab === 'students' && `NIS: ${item.nis} | Kelas: ${item.school_class?.name || '-'} | Device: ${item.device_id ? 'Terikat' : 'Belum'}`}
                    {tab === 'teachers' && `NIP: ${item.nip || '-'} | ${item.subject_specialty || '-'}`}
                    {tab === 'classes' && `Tingkat ${item.grade_level} (${item.major}) | Siswa: ${item.students_count ?? 0}`}
                    {tab === 'academic-years' && `Semester ${item.semester} ${item.is_active ? '(Aktif)' : ''}`}
                    {tab === 'schedules' && `${item.school_class?.name} | Hari ke-${item.day_of_week} (${item.start_time?.slice(0, 5)}-${item.end_time?.slice(0, 5)})`}
                    {tab === 'holidays' && `${item.date?.slice(0, 10)} — ${item.description || ''}`}
                    {tab === 'parents' && `${item.email} | Anak: ${item.children?.map((c) => c.nis).join(', ') || '-'}`}
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-600 text-xs font-semibold hover:bg-blue-100"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    {tab === 'students' && (
                      <button
                        type="button"
                        disabled={!item.device_id}
                        onClick={() => handleResetDevice(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 text-xs font-semibold disabled:opacity-40"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        Reset Device
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-semibold hover:bg-rose-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
