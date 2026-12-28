<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Attendance;
use App\Models\AttendanceLog;
use App\Models\Holiday;
use App\Models\Role;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\SchoolSetting;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use App\Services\RecapExportService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class AdminPortalController extends Controller
{
    public function __construct(private readonly RecapExportService $recapService) {}

    public function dashboard(): JsonResponse
    {
        $today = Carbon::today()->toDateString();
        $totalStudents = Student::count();
        $todayRecords = Attendance::whereDate('date', $today)->whereNull('schedule_id')->get();

        return response()->json([
            'today' => $today,
            'stats' => [
                'total_students' => $totalStudents,
                'total_teachers' => Teacher::count(),
                'total_classes' => SchoolClass::count(),
                'hadir' => $todayRecords->where('status', 'hadir')->count(),
                'terlambat' => $todayRecords->where('status', 'terlambat')->count(),
                'izin' => $todayRecords->where('status', 'izin')->count(),
                'sakit' => $todayRecords->where('status', 'sakit')->count(),
                'alpha' => $todayRecords->where('status', 'alpha')->count(),
                'belum_absen' => max(0, $totalStudents - $todayRecords->count()),
            ],
            'anomalies' => $this->computeAnomalies(),
            'recent_logs' => AttendanceLog::with(['changer:id,name', 'attendance.student.user:id,name'])
                ->orderByDesc('created_at')
                ->limit(10)
                ->get(),
        ]);
    }

    public function anomalies(): JsonResponse
    {
        return response()->json(['anomalies' => $this->computeAnomalies()]);
    }

    private function computeAnomalies(): array
    {
        $since = Carbon::today()->subDays(14)->toDateString();
        $students = Student::with(['user:id,name', 'schoolClass:id,name'])->get();
        $recentByStudent = Attendance::where('date', '>=', $since)
            ->whereNull('schedule_id')
            ->orderByDesc('date')
            ->get()
            ->groupBy('student_id');

        $alerts = [];
        foreach ($students as $student) {
            $records = $recentByStudent->get($student->id, collect())->values();
            if ($records->isEmpty()) {
                continue;
            }

            // Check 3 consecutive alpha from most recent records
            $consecutiveAlpha = 0;
            foreach ($records as $rec) {
                if ($rec->status === 'alpha') {
                    $consecutiveAlpha++;
                } else {
                    break;
                }
            }

            $lateCount = $records->where('status', 'terlambat')->count();

            if ($consecutiveAlpha >= 3 || $lateCount >= 3) {
                $alerts[] = [
                    'student_id' => $student->id,
                    'nis' => $student->nis,
                    'name' => $student->user?->name,
                    'class_name' => $student->schoolClass?->name,
                    'consecutive_alpha' => $consecutiveAlpha,
                    'late_count_14d' => $lateCount,
                    'severity' => $consecutiveAlpha >= 3 ? 'high' : 'medium',
                    'reason' => $consecutiveAlpha >= 3
                        ? "{$consecutiveAlpha}x Alpha berturut-turut"
                        : "{$lateCount}x Terlambat dalam 14 hari terakhir",
                ];
            }
        }

        return $alerts;
    }

    // --- School Settings ---
    public function getSettings(): JsonResponse
    {
        return response()->json(['setting' => SchoolSetting::current()]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'school_name' => ['required', 'string', 'max:150'],
            'school_address' => ['nullable', 'string', 'max:255'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'radius_meters' => ['required', 'integer', 'min:10', 'max:500'],
            'max_gps_accuracy_meters' => ['required', 'numeric', 'min:10', 'max:200'],
            'check_in_time' => ['required', 'string'],
            'check_out_time' => ['required', 'string'],
            'late_tolerance_minutes' => ['required', 'integer', 'min:0', 'max:120'],
        ]);

        $setting = SchoolSetting::current();
        $setting->update($validated);

        return response()->json([
            'message' => 'Pengaturan sekolah & geofencing berhasil diperbarui.',
            'setting' => $setting->fresh(),
        ]);
    }

    // --- Academic Years ---
    public function academicYearsIndex(): JsonResponse
    {
        return response()->json(['items' => AcademicYear::orderByDesc('is_active')->orderByDesc('id')->get()]);
    }

    public function academicYearsStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:32'],
            'semester' => ['required', 'in:ganjil,genap'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after:start_date'],
            'is_active' => ['boolean'],
        ]);

        if (! empty($validated['is_active'])) {
            AcademicYear::query()->update(['is_active' => false]);
        }

        $item = AcademicYear::create($validated);

        return response()->json(['message' => 'Tahun ajaran ditambahkan.', 'item' => $item], 201);
    }

    public function academicYearsUpdate(Request $request, int $id): JsonResponse
    {
        $item = AcademicYear::findOrFail($id);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:32'],
            'semester' => ['required', 'in:ganjil,genap'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after:start_date'],
            'is_active' => ['boolean'],
        ]);

        if (! empty($validated['is_active'])) {
            AcademicYear::where('id', '!=', $id)->update(['is_active' => false]);
        }

        $item->update($validated);

        return response()->json(['message' => 'Tahun ajaran diperbarui.', 'item' => $item]);
    }

    public function academicYearsDestroy(int $id): JsonResponse
    {
        AcademicYear::findOrFail($id)->delete();

        return response()->json(['message' => 'Tahun ajaran dihapus.']);
    }

    // --- Classes ---
    public function classesIndex(): JsonResponse
    {
        $items = SchoolClass::with(['academicYear', 'homeroomTeacher.user'])
            ->withCount('students')
            ->orderBy('name')
            ->get();

        return response()->json(['items' => $items]);
    }

    public function classesStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:50'],
            'grade_level' => ['required', 'in:X,XI,XII'],
            'major' => ['required', 'string', 'max:50'],
            'academic_year_id' => ['required', 'exists:academic_years,id'],
            'homeroom_teacher_id' => ['nullable', 'exists:teachers,id'],
        ]);

        $item = SchoolClass::create($validated);

        return response()->json(['message' => 'Kelas ditambahkan.', 'item' => $item], 201);
    }

    public function classesUpdate(Request $request, int $id): JsonResponse
    {
        $item = SchoolClass::findOrFail($id);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:50'],
            'grade_level' => ['required', 'in:X,XI,XII'],
            'major' => ['required', 'string', 'max:50'],
            'academic_year_id' => ['required', 'exists:academic_years,id'],
            'homeroom_teacher_id' => ['nullable', 'exists:teachers,id'],
        ]);
        $item->update($validated);

        return response()->json(['message' => 'Kelas diperbarui.', 'item' => $item]);
    }

    public function classesDestroy(int $id): JsonResponse
    {
        SchoolClass::findOrFail($id)->delete();

        return response()->json(['message' => 'Kelas dihapus.']);
    }

    // --- Teachers ---
    public function teachersIndex(): JsonResponse
    {
        $items = Teacher::with('user:id,name,email,username,phone,is_active')->orderByDesc('id')->get();

        return response()->json(['items' => $items]);
    }

    public function teachersStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email'],
            'nip' => ['nullable', 'string', 'max:32', 'unique:teachers,nip'],
            'phone' => ['nullable', 'string', 'max:25'],
            'subject_specialty' => ['nullable', 'string', 'max:100'],
            'password' => ['required', 'string', 'min:6'],
        ]);

        $roleId = Role::where('name', Role::TEACHER)->value('id');

        $teacher = DB::transaction(function () use ($validated, $roleId) {
            $user = User::create([
                'role_id' => $roleId,
                'name' => $validated['name'],
                'email' => $validated['email'],
                'username' => $validated['nip'] ?: $validated['email'],
                'phone' => $validated['phone'] ?? null,
                'password' => Hash::make($validated['password']),
            ]);

            return Teacher::create([
                'user_id' => $user->id,
                'nip' => $validated['nip'] ?? null,
                'phone' => $validated['phone'] ?? null,
                'subject_specialty' => $validated['subject_specialty'] ?? null,
            ]);
        });

        return response()->json(['message' => 'Data guru ditambahkan.', 'item' => $teacher->load('user')], 201);
    }

    public function teachersUpdate(Request $request, int $id): JsonResponse
    {
        $teacher = Teacher::with('user')->findOrFail($id);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email,' . $teacher->user_id],
            'nip' => ['nullable', 'string', 'max:32', 'unique:teachers,nip,' . $teacher->id],
            'phone' => ['nullable', 'string', 'max:25'],
            'subject_specialty' => ['nullable', 'string', 'max:100'],
            'password' => ['nullable', 'string', 'min:6'],
        ]);

        DB::transaction(function () use ($teacher, $validated) {
            $userData = [
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'] ?? null,
            ];
            if (! empty($validated['password'])) {
                $userData['password'] = Hash::make($validated['password']);
            }
            $teacher->user->update($userData);
            $teacher->update([
                'nip' => $validated['nip'] ?? null,
                'phone' => $validated['phone'] ?? null,
                'subject_specialty' => $validated['subject_specialty'] ?? null,
            ]);
        });

        return response()->json(['message' => 'Data guru diperbarui.', 'item' => $teacher->fresh('user')]);
    }

    public function teachersDestroy(int $id): JsonResponse
    {
        $teacher = Teacher::findOrFail($id);
        $teacher->user()->delete();

        return response()->json(['message' => 'Data guru dihapus.']);
    }

    // --- Students ---
    public function studentsIndex(Request $request): JsonResponse
    {
        $query = Student::with(['user:id,name,email,username,phone,is_active', 'schoolClass:id,name', 'parentUser:id,name,email']);
        if ($request->filled('class_id')) {
            $query->where('class_id', $request->query('class_id'));
        }

        return response()->json(['items' => $query->orderBy('nis')->get()]);
    }

    public function studentsStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email'],
            'nis' => ['required', 'string', 'max:32', 'unique:students,nis'],
            'nisn' => ['nullable', 'string', 'max:32', 'unique:students,nisn'],
            'class_id' => ['required', 'exists:classes,id'],
            'parent_id' => ['nullable', 'exists:users,id'],
            'gender' => ['required', 'in:L,P'],
            'phone' => ['nullable', 'string', 'max:25'],
            'password' => ['required', 'string', 'min:6'],
        ]);

        $roleId = Role::where('name', Role::STUDENT)->value('id');

        $student = DB::transaction(function () use ($validated, $roleId) {
            $user = User::create([
                'role_id' => $roleId,
                'name' => $validated['name'],
                'email' => $validated['email'],
                'username' => $validated['nis'],
                'phone' => $validated['phone'] ?? null,
                'password' => Hash::make($validated['password']),
            ]);

            return Student::create([
                'user_id' => $user->id,
                'nis' => $validated['nis'],
                'nisn' => $validated['nisn'] ?? null,
                'class_id' => $validated['class_id'],
                'parent_id' => $validated['parent_id'] ?? null,
                'gender' => $validated['gender'],
                'phone' => $validated['phone'] ?? null,
            ]);
        });

        return response()->json(['message' => 'Data siswa ditambahkan.', 'item' => $student->load(['user', 'schoolClass'])], 201);
    }

    public function studentsUpdate(Request $request, int $id): JsonResponse
    {
        $student = Student::with('user')->findOrFail($id);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email,' . $student->user_id],
            'nis' => ['required', 'string', 'max:32', 'unique:students,nis,' . $student->id],
            'nisn' => ['nullable', 'string', 'max:32', 'unique:students,nisn,' . $student->id],
            'class_id' => ['required', 'exists:classes,id'],
            'parent_id' => ['nullable', 'exists:users,id'],
            'gender' => ['required', 'in:L,P'],
            'phone' => ['nullable', 'string', 'max:25'],
            'password' => ['nullable', 'string', 'min:6'],
        ]);

        DB::transaction(function () use ($student, $validated) {
            $userData = [
                'name' => $validated['name'],
                'email' => $validated['email'],
                'username' => $validated['nis'],
                'phone' => $validated['phone'] ?? null,
            ];
            if (! empty($validated['password'])) {
                $userData['password'] = Hash::make($validated['password']);
            }
            $student->user->update($userData);
            $student->update([
                'nis' => $validated['nis'],
                'nisn' => $validated['nisn'] ?? null,
                'class_id' => $validated['class_id'],
                'parent_id' => $validated['parent_id'] ?? null,
                'gender' => $validated['gender'],
                'phone' => $validated['phone'] ?? null,
            ]);
        });

        return response()->json(['message' => 'Data siswa diperbarui.', 'item' => $student->fresh(['user', 'schoolClass'])]);
    }

    public function studentsDestroy(int $id): JsonResponse
    {
        $student = Student::findOrFail($id);
        $student->user()->delete();

        return response()->json(['message' => 'Data siswa dihapus.']);
    }

    public function resetStudentDevice(int $id): JsonResponse
    {
        $student = Student::with('user')->findOrFail($id);
        $student->update([
            'device_id' => null,
            'device_bound_at' => null,
        ]);

        return response()->json([
            'message' => "Device ID siswa {$student->user->name} ({$student->nis}) berhasil direset.",
        ]);
    }

    public function downloadStudentImportTemplate()
    {
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Template Siswa');

        $headers = ['nis', 'name', 'email', 'class_name', 'gender', 'phone', 'password'];
        $col = 'A';
        foreach ($headers as $h) {
            $sheet->setCellValue($col . '1', $h);
            $sheet->getStyle($col . '1')->getFont()->setBold(true);
            $sheet->getColumnDimension($col)->setAutoSize(true);
            $col++;
        }

        $sampleClass = SchoolClass::orderBy('name')->value('name') ?? 'X TSM';
        $sheet->fromArray(['20269001', 'Contoh Siswa Baru', 'contoh9001@smktb.sch.id', $sampleClass, 'L', '081234567890', 'password'], null, 'A2');

        $writer = new Xlsx($spreadsheet);

        return response()->streamDownload(function () use ($writer) {
            $writer->save('php://output');
        }, 'template-import-siswa.xlsx', [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    public function importStudents(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:xlsx,xls,csv,txt', 'max:5120'],
        ]);

        $spreadsheet = IOFactory::load($request->file('file')->getRealPath());
        $rows = $spreadsheet->getActiveSheet()->toArray(null, true, true, false);

        if (count($rows) < 2) {
            return response()->json(['message' => 'File kosong atau tidak memiliki baris data.'], 422);
        }

        $header = array_map(fn ($h) => strtolower(trim((string) $h)), $rows[0]);
        $colMap = array_flip($header);

        foreach (['nis', 'name', 'email', 'class_name'] as $requiredCol) {
            if (! array_key_exists($requiredCol, $colMap)) {
                return response()->json([
                    'message' => "Kolom wajib '{$requiredCol}' tidak ditemukan pada header file.",
                ], 422);
            }
        }

        $roleId = Role::where('name', Role::STUDENT)->value('id');
        $classesByName = SchoolClass::all()->keyBy(fn ($c) => strtoupper(trim($c->name)));

        $imported = 0;
        $skipped = [];

        DB::transaction(function () use ($rows, $colMap, $roleId, $classesByName, &$imported, &$skipped) {
            foreach (array_slice($rows, 1) as $idx => $row) {
                $rowNum = $idx + 2;
                $nis = trim((string) ($row[$colMap['nis']] ?? ''));
                $name = trim((string) ($row[$colMap['name']] ?? ''));
                $email = trim((string) ($row[$colMap['email']] ?? ''));
                $className = strtoupper(trim((string) ($row[$colMap['class_name']] ?? '')));
                $gender = strtoupper(trim((string) ($row[$colMap['gender'] ?? -1] ?? 'L')));
                $phone = trim((string) ($row[$colMap['phone'] ?? -1] ?? ''));
                $rawPass = trim((string) ($row[$colMap['password'] ?? -1] ?? ''));

                if ($nis === '' && $name === '' && $email === '') {
                    continue;
                }

                if ($nis === '' || $name === '' || $email === '' || ! isset($classesByName[$className])) {
                    $skipped[] = "Baris {$rowNum}: data tidak lengkap atau kelas '{$className}' tidak ditemukan.";
                    continue;
                }

                if (Student::where('nis', $nis)->exists() || User::where('email', $email)->exists()) {
                    $skipped[] = "Baris {$rowNum}: NIS ({$nis}) atau Email ({$email}) sudah terdaftar.";
                    continue;
                }

                $user = User::create([
                    'role_id' => $roleId,
                    'name' => $name,
                    'email' => $email,
                    'username' => $nis,
                    'phone' => $phone !== '' ? $phone : null,
                    'password' => Hash::make($rawPass !== '' ? $rawPass : 'password'),
                    'is_active' => true,
                ]);

                Student::create([
                    'user_id' => $user->id,
                    'nis' => $nis,
                    'nisn' => '008' . $nis,
                    'class_id' => $classesByName[$className]->id,
                    'gender' => in_array($gender, ['L', 'P'], true) ? $gender : 'L',
                    'phone' => $phone !== '' ? $phone : null,
                ]);

                $imported++;
            }
        });

        return response()->json([
            'message' => "Import selesai: {$imported} siswa ditambahkan" . (count($skipped) ? ', ' . count($skipped) . ' baris dilewati.' : '.'),
            'imported_count' => $imported,
            'skipped' => $skipped,
        ]);
    }

    // --- Parents ---
    public function parentsIndex(): JsonResponse
    {
        $roleId = Role::where('name', Role::PARENT)->value('id');
        $items = User::where('role_id', $roleId)->with('children.schoolClass')->orderBy('name')->get();

        return response()->json(['items' => $items]);
    }

    public function parentsStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:25'],
            'password' => ['required', 'string', 'min:6'],
        ]);

        $roleId = Role::where('name', Role::PARENT)->value('id');
        $user = User::create([
            'role_id' => $roleId,
            'name' => $validated['name'],
            'email' => $validated['email'],
            'username' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => Hash::make($validated['password']),
        ]);

        return response()->json(['message' => 'Akun orang tua ditambahkan.', 'item' => $user], 201);
    }

    public function parentsUpdate(Request $request, int $id): JsonResponse
    {
        $roleId = Role::where('name', Role::PARENT)->value('id');
        $user = User::where('role_id', $roleId)->findOrFail($id);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email,' . $user->id],
            'phone' => ['nullable', 'string', 'max:25'],
            'password' => ['nullable', 'string', 'min:6'],
        ]);

        $data = [
            'name' => $validated['name'],
            'email' => $validated['email'],
            'username' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
        ];
        if (! empty($validated['password'])) {
            $data['password'] = Hash::make($validated['password']);
        }
        $user->update($data);

        return response()->json(['message' => 'Akun orang tua diperbarui.', 'item' => $user->fresh()]);
    }

    public function parentsDestroy(int $id): JsonResponse
    {
        $roleId = Role::where('name', Role::PARENT)->value('id');
        User::where('role_id', $roleId)->findOrFail($id)->delete();

        return response()->json(['message' => 'Akun orang tua dihapus.']);
    }

    // --- Schedules ---
    public function schedulesIndex(): JsonResponse
    {
        $items = Schedule::with(['academicYear', 'schoolClass', 'teacher.user'])
            ->orderBy('day_of_week')
            ->orderBy('start_time')
            ->get();

        return response()->json(['items' => $items]);
    }

    public function schedulesStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'academic_year_id' => ['required', 'exists:academic_years,id'],
            'class_id' => ['required', 'exists:classes,id'],
            'teacher_id' => ['required', 'exists:teachers,id'],
            'subject_name' => ['required', 'string', 'max:100'],
            'day_of_week' => ['required', 'integer', 'between:1,7'],
            'start_time' => ['required', 'string'],
            'end_time' => ['required', 'string'],
        ]);

        $item = Schedule::create($validated);

        return response()->json(['message' => 'Jadwal ditambahkan.', 'item' => $item], 201);
    }

    public function schedulesUpdate(Request $request, int $id): JsonResponse
    {
        $item = Schedule::findOrFail($id);
        $validated = $request->validate([
            'academic_year_id' => ['required', 'exists:academic_years,id'],
            'class_id' => ['required', 'exists:classes,id'],
            'teacher_id' => ['required', 'exists:teachers,id'],
            'subject_name' => ['required', 'string', 'max:100'],
            'day_of_week' => ['required', 'integer', 'between:1,7'],
            'start_time' => ['required', 'string'],
            'end_time' => ['required', 'string'],
        ]);
        $item->update($validated);

        return response()->json(['message' => 'Jadwal diperbarui.', 'item' => $item]);
    }

    public function schedulesDestroy(int $id): JsonResponse
    {
        Schedule::findOrFail($id)->delete();

        return response()->json(['message' => 'Jadwal dihapus.']);
    }

    // --- Holidays ---
    public function holidaysIndex(): JsonResponse
    {
        return response()->json(['items' => Holiday::orderByDesc('date')->get()]);
    }

    public function holidaysStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date' => ['required', 'date', 'unique:holidays,date'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string'],
        ]);

        $item = Holiday::create($validated);

        return response()->json(['message' => 'Hari libur ditambahkan.', 'item' => $item], 201);
    }

    public function holidaysUpdate(Request $request, int $id): JsonResponse
    {
        $item = Holiday::findOrFail($id);
        $validated = $request->validate([
            'date' => ['required', 'date', 'unique:holidays,date,' . $id],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string'],
        ]);
        $item->update($validated);

        return response()->json(['message' => 'Hari libur diperbarui.', 'item' => $item]);
    }

    public function holidaysDestroy(int $id): JsonResponse
    {
        Holiday::findOrFail($id)->delete();

        return response()->json(['message' => 'Hari libur dihapus.']);
    }

    // --- Audit & Exports ---
    public function selfieAudit(Request $request): JsonResponse
    {
        $date = $request->query('date', Carbon::today()->toDateString());
        $setting = SchoolSetting::current();
        $nearThreshold = (int) round($setting->radius_meters * 0.8);

        $items = Attendance::with(['student.user', 'student.schoolClass'])
            ->whereDate('date', $date)
            ->whereNotNull('selfie_path')
            ->orderByDesc('check_in_at')
            ->get()
            ->map(function (Attendance $att) use ($nearThreshold) {
                return [
                    'id' => $att->id,
                    'student_name' => $att->student->user->name,
                    'nis' => $att->student->nis,
                    'class_name' => $att->student->schoolClass?->name,
                    'status' => $att->status,
                    'check_in_at' => $att->check_in_at?->format('H:i:s'),
                    'check_out_at' => $att->check_out_at?->format('H:i:s'),
                    'has_check_out_selfie' => (bool) $att->check_out_selfie_path,
                    'distance_meters' => $att->distance_meters,
                    'gps_accuracy' => $att->gps_accuracy,
                    'near_boundary' => $att->distance_meters !== null && $att->distance_meters >= $nearThreshold,
                ];
            });

        return response()->json([
            'date' => $date,
            'radius_meters' => $setting->radius_meters,
            'near_threshold' => $nearThreshold,
            'items' => $items,
        ]);
    }

    public function attendanceLogs(): JsonResponse
    {
        $logs = AttendanceLog::with(['changer:id,name', 'attendance.student.user:id,name', 'attendance.student.schoolClass:id,name'])
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();

        return response()->json(['logs' => $logs]);
    }

    public function recap(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'class_id' => ['required', 'exists:classes,id'],
            'month' => ['required', 'date_format:Y-m'],
        ]);

        return response()->json(
            $this->recapService->buildMonthlyRecap((int) $validated['class_id'], $validated['month'])
        );
    }

    public function exportRecap(Request $request)
    {
        $validated = $request->validate([
            'class_id' => ['required', 'exists:classes,id'],
            'month' => ['required', 'date_format:Y-m'],
            'format' => ['required', 'in:pdf,xlsx'],
        ]);

        if ($validated['format'] === 'pdf') {
            return $this->recapService->exportPdf((int) $validated['class_id'], $validated['month']);
        }

        return $this->recapService->exportXlsx((int) $validated['class_id'], $validated['month']);
    }
}
