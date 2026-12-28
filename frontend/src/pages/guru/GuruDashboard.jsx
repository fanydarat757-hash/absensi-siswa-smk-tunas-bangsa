import { useEffect, useState } from 'react';
import { Users, CheckCircle2, Clock, FileWarning, Camera } from 'lucide-react';
import api from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';

export default function GuruDashboard() {
  const [dash, setDash] = useState(null);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [notesMap, setNotesMap] = useState({});
  const [toast, setToast] = useState('');

  const loadDash = async () => {
    const res = await api.get('/teacher/dashboard');
    setDash(res.data);
    if (!selectedClassId && res.data.classes?.length) {
      setSelectedClassId(String(res.data.classes[0].id));
    }
  };

  const loadClassStudents = async (cid, d) => {
    if (!cid) return;
    setLoadingStudents(true);
    try {
      const res = await api.get(`/teacher/classes/${cid}/students?date=${d}`);
      setStudents(res.data.students || []);
      const initialNotes = {};
      (res.data.students || []).forEach((s) => {
        initialNotes[s.student_id] = s.attendance?.notes || '';
      });
      setNotesMap(initialNotes);
    } finally {
      setLoadingStudents(false);
    }
  };

  useEffect(() => {
    loadDash();
  }, []);

  useEffect(() => {
    if (selectedClassId) {
      loadClassStudents(selectedClassId, date);
    }
  }, [selectedClassId, date]);

  const handleQuickStatus = async (studentId, status) => {
    setSavingId(studentId);
    setToast('');
    try {
      await api.post('/teacher/attendances/manual', {
        student_id: studentId,
        date,
        status,
        notes: notesMap[studentId] || null,
        reason: `Koreksi / input manual oleh Guru (${status})`,
      });
      setToast('Status kehadiran siswa berhasil diperbarui.');
      await Promise.all([loadClassStudents(selectedClassId, date), loadDash()]);
    } catch (err) {
      setToast(err.response?.data?.message || 'Gagal memperbarui status.');
    } finally {
      setSavingId(null);
    }
  };

  const handleMarkAllPresent = async () => {
    if (!selectedClassId) return;
    setBulkSaving(true);
    setToast('');
    try {
      const res = await api.post(`/teacher/classes/${selectedClassId}/mark-all-present`, { date });
      setToast(res.data.message);
      await Promise.all([loadClassStudents(selectedClassId, date), loadDash()]);
    } catch (err) {
      setToast(err.response?.data?.message || 'Gagal menandai hadir massal.');
    } finally {
      setBulkSaving(false);
    }
  };

  const summary = dash?.today_summary;

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Siswa Diampu</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{summary?.total_students ?? 0}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Hadir / Telat Hari Ini</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">
            {(summary?.hadir ?? 0) + (summary?.terlambat ?? 0)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Izin Menunggu</span>
            <FileWarning className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">{summary?.pending_leaves ?? 0}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Foto Selfie Hari Ini</span>
            <Camera className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-extrabold text-indigo-600 mt-1">{summary?.today_selfies ?? 0}</p>
        </div>
      </div>

      {/* Quick Manual Attendance & Correction */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Absensi Manual & Koreksi Kehadiran Siswa</h2>
            <p className="text-xs text-slate-500">
              Untuk siswa yang HP bermasalah atau koreksi status (Hadir, Terlambat, Izin, Sakit, Alpha).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white font-medium"
            >
              {dash?.classes?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
            />
            <button
              type="button"
              disabled={bulkSaving || !students.length}
              onClick={handleMarkAllPresent}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
            >
              {bulkSaving ? 'Menyimpan...' : 'Tandai Semua Hadir'}
            </button>
          </div>
        </div>

        {toast && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
            {toast}
          </div>
        )}

        {loadingStudents ? (
          <div className="py-8 text-center text-xs text-slate-500">Memuat daftar siswa...</div>
        ) : (
          <>
            {/* Mobile Card List (< md) */}
            <div className="md:hidden space-y-3">
              {students.map((s) => (
                <div key={s.student_id} className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 bg-slate-50/50">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">NIS: {s.nis}</p>
                    </div>
                    {s.attendance ? (
                      <StatusBadge status={s.attendance.status} />
                    ) : (
                      <span className="text-xs text-slate-400">Belum Absen</span>
                    )}
                  </div>

                  <input
                    type="text"
                    placeholder="Catatan keterlambatan / keterangan..."
                    value={notesMap[s.student_id] || ''}
                    onChange={(e) => setNotesMap({ ...notesMap, [s.student_id]: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  />

                  <div className="flex flex-wrap gap-1.5">
                    {['hadir', 'terlambat', 'izin', 'sakit', 'alpha'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={savingId === s.student_id}
                        onClick={() => handleQuickStatus(s.student_id, st)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold capitalize border transition ${
                          s.attendance?.status === st
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Full Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-3 px-3">NIS</th>
                    <th className="py-3 px-3">Nama Siswa</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Sumber / Jam</th>
                    <th className="py-3 px-3">Catatan</th>
                    <th className="py-3 px-3 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => (
                    <tr key={s.student_id} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-mono text-xs text-slate-600">{s.nis}</td>
                      <td className="py-3 px-3 font-semibold text-slate-900">{s.name}</td>
                      <td className="py-3 px-3">
                        {s.attendance ? (
                          <StatusBadge status={s.attendance.status} />
                        ) : (
                          <span className="text-xs text-slate-400">Belum Absen</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-500">
                        {s.attendance?.check_in_at
                          ? new Date(s.attendance.check_in_at).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-'}{' '}
                        {s.attendance?.source ? `(${s.attendance.source})` : ''}
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="text"
                          placeholder="Catatan..."
                          value={notesMap[s.student_id] || ''}
                          onChange={(e) => setNotesMap({ ...notesMap, [s.student_id]: e.target.value })}
                          className="w-full min-w-[140px] px-2.5 py-1 rounded-lg border border-slate-300 text-xs"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-end gap-1">
                          {['hadir', 'terlambat', 'izin', 'sakit', 'alpha'].map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={savingId === s.student_id}
                              onClick={() => handleQuickStatus(s.student_id, st)}
                              className={`px-2 py-1 rounded-lg text-[11px] font-semibold capitalize border ${
                                s.attendance?.status === st
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
