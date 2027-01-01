<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\AttendanceLog;
use App\Models\LeaveRequest;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\SchoolSetting;
use App\Models\Student;
use App\Services\ParentNotificationService;
use App\Services\RecapExportService;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TeacherPortalController extends Controller
{
    public function __construct(private readonly RecapExportService $recapService) {}

    private function teacherClassIds(int $teacherId): array
    {
        $homeroomIds = SchoolClass::where('homeroom_teacher_id', $teacherId)->pluck('id')->all();
        $scheduleIds = Schedule::where('teacher_id', $teacherId)->where('is_active', true)->pluck('class_id')->all();
        $allIds = SchoolClass::orderBy('name')->pluck('id')->all();

        return array_values(array_unique(array_merge($homeroomIds, $scheduleIds, $allIds)));
    }

    public function dashboard(Request $request): JsonResponse
    {
        $teacher = $request->user()->teacher()->with('user')->firstOrFail();
        $classIds = $this->teacherClassIds($teacher->id);
        $classes = SchoolClass::withCount('students')->whereIn('id', $classIds)->get();
        $today = Carbon::today()->toDateString();

        $studentIds = Student::whereIn('class_id', $classIds)->pluck('id');
        $todayAttendances = Attendance::whereIn('student_id', $studentIds)
            ->whereDate('date', $today)
            ->whereNull('schedule_id')
            ->get();

        $pendingLeaves = LeaveRequest::whereIn('student_id', $studentIds)
            ->where('status', 'pending')
            ->count();

        $todaySelfies = $todayAttendances->whereNotNull('selfie_path')->count();

        return response()->json([
            'teacher' => [
                'id' => $teacher->id,
                'name' => $teacher->user->name,
                'nip' => $teacher->nip,
                'subject_specialty' => $teacher->subject_specialty,
            ],
            'classes' => $classes,
            'today_summary' => [
                'total_students' => $studentIds->count(),
                'hadir' => $todayAttendances->where('status', 'hadir')->count(),
                'terlambat' => $todayAttendances->where('status', 'terlambat')->count(),
                'izin' => $todayAttendances->where('status', 'izin')->count(),
                'sakit' => $todayAttendances->where('status', 'sakit')->count(),
                'alpha' => $todayAttendances->where('status', 'alpha')->count(),
                'belum_absen' => max(0, $studentIds->count() - $todayAttendances->count()),
                'pending_leaves' => $pendingLeaves,
                'today_selfies' => $todaySelfies,
            ],
        ]);
    }

    public function classStudents(Request $request, int $classId): JsonResponse
    {
        $teacher = $request->user()->teacher()->firstOrFail();
        $classIds = $this->teacherClassIds($teacher->id);
        if (! in_array($classId, $classIds, true)) {
            return response()->json(['message' => 'Anda tidak mengampu kelas ini.'], 403);
        }

        $date = $request->query('date', Carbon::today()->toDateString());
        $scheduleId = $request->query('schedule_id');
        $schoolClass = SchoolClass::findOrFail($classId);
        $students = Student::with('user')
            ->where('class_id', $classId)
            ->orderBy('nis')
            ->get();

        $schedules = Schedule::where('class_id', $classId)
            ->where('is_active', true)
            ->orderBy('day_of_week')
            ->orderBy('start_time')
            ->get();

        $attQuery = Attendance::whereIn('student_id', $students->pluck('id'))
            ->whereDate('date', $date);
        if ($scheduleId) {
            $attQuery->where('schedule_id', $scheduleId);
        } else {
            $attQuery->whereNull('schedule_id');
        }
        $attendances = $attQuery->get()->keyBy('student_id');

        $list = $students->map(function (Student $s) use ($attendances) {
            $att = $attendances->get($s->id);
            return [
                'student_id' => $s->id,
                'nis' => $s->nis,
                'name' => $s->user->name,
                'gender' => $s->gender,
                'attendance' => $att,
            ];
        });

        return response()->json([
            'date' => $date,
            'schedule_id' => $scheduleId ? (int) $scheduleId : null,
            'school_class' => $schoolClass,
            'schedules' => $schedules,
            'students' => $list,
        ]);
    }

    public function manualAttendance(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'exists:students,id'],
            'schedule_id' => ['nullable', 'exists:schedules,id'],
            'date' => ['required', 'date'],
            'status' => ['required', 'in:hadir,terlambat,izin,sakit,alpha'],
            'notes' => ['nullable', 'string', 'max:500'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $teacher = $request->user()->teacher()->firstOrFail();
        $student = Student::with('user')->findOrFail($validated['student_id']);
        $classIds = $this->teacherClassIds($teacher->id);

        if (! in_array($student->class_id, $classIds, true)) {
            return response()->json(['message' => 'Siswa bukan dari kelas yang Anda ampu.'], 403);
        }

        $attendance = Attendance::firstOrNew([
            'student_id' => $student->id,
            'date' => $validated['date'],
            'schedule_id' => $validated['schedule_id'] ?? null,
        ]);

        $oldStatus = $attendance->exists ? $attendance->status : null;

        $attendance->fill([
            'status' => $validated['status'],
            'source' => 'manual_teacher',
            'notes' => $validated['notes'] ?? $attendance->notes,
            'check_in_at' => $attendance->check_in_at ?? (in_array($validated['status'], ['hadir', 'terlambat'], true) ? now() : null),
        ]);
        $attendance->save();

        AttendanceLog::create([
            'attendance_id' => $attendance->id,
            'changed_by' => $request->user()->id,
            'old_status' => $oldStatus,
            'new_status' => $validated['status'],
            'reason' => $validated['reason'] ?? ($validated['notes'] ?? 'Input/koreksi manual oleh Guru'),
        ]);

        ParentNotificationService::notify(
            $student,
            'Pembaruan Status Kehadiran',
            "Status kehadiran {$student->user->name} tanggal {$validated['date']} dicatat sebagai " . strtoupper($validated['status']) . " oleh Guru.",
            $validated['status'] === 'alpha' ? 'alpha' : 'info'
        );

        return response()->json([
            'message' => 'Status kehadiran siswa berhasil disimpan.',
            'attendance' => $attendance,
        ]);
    }

    public function markAllPresent(Request $request, int $classId): JsonResponse
    {
        $validated = $request->validate([
            'date' => ['required', 'date'],
        ]);

        $teacher = $request->user()->teacher()->firstOrFail();
        $classIds = $this->teacherClassIds($teacher->id);
        if (! in_array($classId, $classIds, true)) {
            return response()->json(['message' => 'Anda tidak mengampu kelas ini.'], 403);
        }

        $students = Student::with('user')->where('class_id', $classId)->get();
        $existingIds = Attendance::whereIn('student_id', $students->pluck('id'))
            ->whereDate('date', $validated['date'])
            ->whereNull('schedule_id')
            ->pluck('student_id')
            ->all();

        $marked = 0;
        foreach ($students as $student) {
            if (in_array($student->id, $existingIds, true)) {
                continue;
            }

            $att = Attendance::create([
                'student_id' => $student->id,
                'date' => $validated['date'],
                'schedule_id' => null,
                'status' => 'hadir',
                'source' => 'manual_teacher',
                'check_in_at' => now(),
                'notes' => 'Ditandai hadir massal oleh Guru',
            ]);

            AttendanceLog::create([
                'attendance_id' => $att->id,
                'changed_by' => $request->user()->id,
                'old_status' => null,
                'new_status' => 'hadir',
                'reason' => 'Absensi massal (Tandai Semua Hadir)',
            ]);

            ParentNotificationService::notify(
                $student,
                'Kehadiran Tercatat',
                "{$student->user->name} tercatat HADIR pada tanggal {$validated['date']} oleh Guru.",
                'check_in'
            );
            $marked++;
        }

        return response()->json([
            'message' => $marked > 0
                ? "{$marked} siswa yang belum absen ditandai Hadir."
                : 'Semua siswa di kelas ini sudah memiliki catatan kehadiran.',
            'marked_count' => $marked,
        ]);
    }

    public function leaves(Request $request): JsonResponse
    {
        $teacher = $request->user()->teacher()->firstOrFail();
        $classIds = $this->teacherClassIds($teacher->id);
        $studentIds = Student::whereIn('class_id', $classIds)->pluck('id');

        $leaves = LeaveRequest::with(['student.user', 'student.schoolClass', 'reviewer:id,name'])
            ->whereIn('student_id', $studentIds)
            ->orderByRaw("CASE WHEN status = 'pending' THEN 1 WHEN status = 'approved' THEN 2 ELSE 3 END")
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['leaves' => $leaves]);
    }

    public function reviewLeave(Request $request, int $leaveId): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:approved,rejected'],
            'review_notes' => ['nullable', 'string', 'max:500'],
        ]);

        $teacher = $request->user()->teacher()->firstOrFail();
        $classIds = $this->teacherClassIds($teacher->id);
        $leave = LeaveRequest::with('student.user')->findOrFail($leaveId);

        if (! in_array($leave->student->class_id, $classIds, true)) {
            return response()->json(['message' => 'Akses ditolak untuk siswa kelas lain.'], 403);
        }

        $leave->update([
            'status' => $validated['status'],
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
            'review_notes' => $validated['review_notes'] ?? null,
        ]);

        if ($validated['status'] === 'approved') {
            $period = CarbonPeriod::create($leave->date_start, $leave->date_end);
            foreach ($period as $day) {
                $dateStr = $day->toDateString();
                $att = Attendance::firstOrNew([
                    'student_id' => $leave->student_id,
                    'date' => $dateStr,
                    'schedule_id' => null,
                ]);
                $oldStatus = $att->exists ? $att->status : null;
                $att->fill([
                    'status' => $leave->type,
                    'source' => 'leave_approved',
                    'notes' => $leave->reason,
                ]);
                $att->save();

                AttendanceLog::create([
                    'attendance_id' => $att->id,
                    'changed_by' => $request->user()->id,
                    'old_status' => $oldStatus,
                    'new_status' => $leave->type,
                    'reason' => 'Surat izin/sakit disetujui',
                ]);
            }
        }

        ParentNotificationService::notify(
            $leave->student,
            'Status Pengajuan Izin/Sakit',
            "Pengajuan {$leave->type} untuk {$leave->student->user->name} telah " . ($validated['status'] === 'approved' ? 'DISETUJUI' : 'DITOLAK') . '.',
            'leave'
        );

        return response()->json([
            'message' => 'Pengajuan izin/sakit berhasil diverifikasi.',
            'leave' => $leave->fresh(),
        ]);
    }

    public function selfieAudit(Request $request): JsonResponse
    {
        $teacher = $request->user()->teacher()->firstOrFail();
        $classIds = $this->teacherClassIds($teacher->id);
        $studentIds = Student::whereIn('class_id', $classIds)->pluck('id');
        $date = $request->query('date', Carbon::today()->toDateString());
        $setting = SchoolSetting::current();
        $nearThreshold = (int) round($setting->radius_meters * 0.8);

        $items = Attendance::with(['student.user', 'student.schoolClass'])
            ->whereIn('student_id', $studentIds)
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

    public function recap(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'class_id' => ['required', 'exists:classes,id'],
            'month' => ['required', 'date_format:Y-m'],
        ]);

        $teacher = $request->user()->teacher()->firstOrFail();
        $classIds = $this->teacherClassIds($teacher->id);
        if (! in_array((int) $validated['class_id'], $classIds, true)) {
            return response()->json(['message' => 'Akses ditolak untuk kelas ini.'], 403);
        }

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

        $teacher = $request->user()->teacher()->firstOrFail();
        $classIds = $this->teacherClassIds($teacher->id);
        if (! in_array((int) $validated['class_id'], $classIds, true)) {
            return response()->json(['message' => 'Akses ditolak untuk kelas ini.'], 403);
        }

        if ($validated['format'] === 'pdf') {
            return $this->recapService->exportPdf((int) $validated['class_id'], $validated['month']);
        }

        return $this->recapService->exportXlsx((int) $validated['class_id'], $validated['month']);
    }
}
