<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\Schedule;
use App\Models\SchoolSetting;
use App\Services\GeoService;
use App\Services\ParentNotificationService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class StudentPortalController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $student = $request->user()->student()->with(['schoolClass', 'user'])->firstOrFail();
        $setting = SchoolSetting::current();
        $today = Carbon::today()->toDateString();
        $dayOfWeek = Carbon::now()->dayOfWeekIso;

        $todayAttendance = Attendance::where('student_id', $student->id)
            ->whereDate('date', $today)
            ->whereNull('schedule_id')
            ->first();

        $schedules = Schedule::with('teacher.user')
            ->where('class_id', $student->class_id)
            ->where('day_of_week', $dayOfWeek)
            ->where('is_active', true)
            ->orderBy('start_time')
            ->get();

        $scheduleAttendances = Attendance::where('student_id', $student->id)
            ->whereDate('date', $today)
            ->whereNotNull('schedule_id')
            ->get()
            ->keyBy('schedule_id');

        $schedules = $schedules->map(function (Schedule $sch) use ($scheduleAttendances) {
            $arr = $sch->toArray();
            $arr['today_attendance'] = $scheduleAttendances->get($sch->id);
            return $arr;
        });

        $holiday = Holiday::whereDate('date', $today)->first();

        $recentAttendances = Attendance::where('student_id', $student->id)
            ->whereNull('schedule_id')
            ->orderByDesc('date')
            ->limit(10)
            ->get();

        $monthStart = Carbon::now()->startOfMonth()->toDateString();
        $monthEnd = Carbon::now()->endOfMonth()->toDateString();
        $monthRecords = Attendance::where('student_id', $student->id)
            ->whereNull('schedule_id')
            ->whereBetween('date', [$monthStart, $monthEnd])
            ->get();

        return response()->json([
            'server_time' => now()->toIso8601String(),
            'server_time_formatted' => now()->format('d M Y, H:i:s'),
            'student' => [
                'id' => $student->id,
                'nis' => $student->nis,
                'name' => $student->user->name,
                'class_name' => $student->schoolClass?->name,
                'device_bound' => (bool) $student->device_id,
            ],
            'school_setting' => [
                'school_name' => $setting->school_name,
                'latitude' => $setting->latitude,
                'longitude' => $setting->longitude,
                'radius_meters' => $setting->radius_meters,
                'max_gps_accuracy_meters' => $setting->max_gps_accuracy_meters,
                'check_in_time' => $setting->check_in_time,
                'check_out_time' => $setting->check_out_time,
                'late_tolerance_minutes' => $setting->late_tolerance_minutes,
            ],
            'holiday' => $holiday,
            'today_attendance' => $todayAttendance,
            'schedules' => $schedules,
            'monthly_summary' => [
                'hadir' => $monthRecords->where('status', 'hadir')->count(),
                'terlambat' => $monthRecords->where('status', 'terlambat')->count(),
                'izin' => $monthRecords->where('status', 'izin')->count(),
                'sakit' => $monthRecords->where('status', 'sakit')->count(),
                'alpha' => $monthRecords->where('status', 'alpha')->count(),
            ],
            'recent_attendances' => $recentAttendances,
        ]);
    }

    public function checkIn(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'gps_accuracy' => ['required', 'numeric', 'min:0'],
            'device_id' => ['required', 'string', 'min:6', 'max:100'],
            'selfie' => ['required', 'file', 'mimes:jpg,jpeg,webp,png', 'max:1024'],
            'schedule_id' => ['nullable', 'exists:schedules,id'],
        ]);

        $student = $request->user()->student()->with('user')->firstOrFail();
        $setting = SchoolSetting::current();
        $now = now();
        $today = $now->toDateString();

        // Check holiday
        if ($holiday = Holiday::whereDate('date', $today)->first()) {
            return response()->json([
                'message' => "Hari ini adalah hari libur ({$holiday->name}). Absensi tidak diperlukan.",
            ], 422);
        }

        // Anti-cheat 1: GPS Accuracy <= max (default 50m)
        if ((float) $validated['gps_accuracy'] > $setting->max_gps_accuracy_meters) {
            return response()->json([
                'message' => sprintf(
                    'Akurasi GPS terlalu rendah (%.0f m). Maksimal akurasi yang diizinkan adalah %.0f m. Pastikan GPS aktif dan di area terbuka.',
                    $validated['gps_accuracy'],
                    $setting->max_gps_accuracy_meters
                ),
            ], 422);
        }

        // Anti-cheat 2: Haversine Geofencing
        $distance = GeoService::haversineMeters(
            (float) $validated['latitude'],
            (float) $validated['longitude'],
            (float) $setting->latitude,
            (float) $setting->longitude
        );

        if ($distance > $setting->radius_meters) {
            return response()->json([
                'message' => "Lokasi Anda berada di luar radius sekolah ({$distance} m dari titik pusat; batas maksimal {$setting->radius_meters} m).",
                'distance_meters' => $distance,
                'radius_meters' => $setting->radius_meters,
            ], 422);
        }

        // Anti-cheat 3: Device Binding (1 device_id cannot check-in for >1 student on same date, and bound student must match)
        $deviceId = $validated['device_id'];
        $usedByOtherToday = Attendance::whereDate('date', $today)
            ->where('device_id', $deviceId)
            ->where('student_id', '!=', $student->id)
            ->exists();

        if ($usedByOtherToday) {
            return response()->json([
                'message' => 'Perangkat ini sudah digunakan untuk absensi akun siswa lain hari ini (Device Binding).',
            ], 422);
        }

        if ($student->device_id && $student->device_id !== $deviceId) {
            return response()->json([
                'message' => 'Akun Anda terikat pada perangkat berbeda. Hubungi Admin/TU untuk reset perangkat.',
            ], 422);
        }

        if (! $student->device_id) {
            $student->update([
                'device_id' => $deviceId,
                'device_bound_at' => $now,
            ]);
        }

        // Prevent duplicate check-in
        $scheduleId = $validated['schedule_id'] ?? null;
        $existing = Attendance::where('student_id', $student->id)
            ->whereDate('date', $today)
            ->where('schedule_id', $scheduleId)
            ->first();

        if ($existing && $existing->check_in_at) {
            return response()->json([
                'message' => 'Anda sudah melakukan check-in hari ini.',
            ], 422);
        }

        // Store selfie in private disk (storage/app/private/selfies)
        $ext = $request->file('selfie')->getClientOriginalExtension() ?: 'webp';
        $filename = sprintf('%s_in_%s.%s', $student->nis, $now->format('His'), $ext);
        $selfiePath = $request->file('selfie')->storeAs("selfies/{$today}", $filename, 'local');

        // Server time authority for lateness
        $deadline = Carbon::parse("{$today} {$setting->check_in_time}")
            ->addMinutes($setting->late_tolerance_minutes);
        $isLate = $now->greaterThan($deadline);
        $status = $isLate ? 'terlambat' : 'hadir';
        $lateMinutes = $isLate ? (int) $deadline->diffInMinutes($now) + $setting->late_tolerance_minutes : 0;

        $attendance = $existing ?? new Attendance([
            'student_id' => $student->id,
            'schedule_id' => $scheduleId,
            'date' => $today,
        ]);

        $attendance->fill([
            'check_in_at' => $now,
            'status' => $status,
            'latitude' => $validated['latitude'],
            'longitude' => $validated['longitude'],
            'distance_meters' => $distance,
            'gps_accuracy' => $validated['gps_accuracy'],
            'selfie_path' => $selfiePath,
            'device_id' => $deviceId,
            'source' => 'gps_selfie',
            'notes' => $isLate ? "Terlambat ({$now->format('H:i')} WIB)" : null,
        ]);
        $attendance->save();

        ParentNotificationService::notify(
            $student,
            $isLate ? 'Peringatan Keterlambatan' : 'Check-in Berhasil',
            $isLate
                ? "{$student->user->name} tercatat TERLAMBAT masuk sekolah pada pukul {$now->format('H:i')} WIB (jarak {$distance}m)."
                : "{$student->user->name} telah check-in di sekolah pada pukul {$now->format('H:i')} WIB (jarak {$distance}m).",
            $isLate ? 'terlambat' : 'check_in'
        );

        return response()->json([
            'message' => $isLate
                ? "Check-in berhasil pada {$now->format('H:i')} WIB (Status: Terlambat)."
                : "Check-in berhasil pada {$now->format('H:i')} WIB (Status: Hadir).",
            'attendance' => $attendance,
            'late_minutes' => $lateMinutes,
        ], 201);
    }

    public function checkOut(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'gps_accuracy' => ['required', 'numeric', 'min:0'],
            'device_id' => ['required', 'string', 'min:6', 'max:100'],
            'selfie' => ['required', 'file', 'mimes:jpg,jpeg,webp,png', 'max:1024'],
            'schedule_id' => ['nullable', 'exists:schedules,id'],
        ]);

        $student = $request->user()->student()->with('user')->firstOrFail();
        $setting = SchoolSetting::current();
        $now = now();
        $today = $now->toDateString();

        if ((float) $validated['gps_accuracy'] > $setting->max_gps_accuracy_meters) {
            return response()->json([
                'message' => 'Akurasi GPS terlalu rendah untuk check-out.',
            ], 422);
        }

        $distance = GeoService::haversineMeters(
            (float) $validated['latitude'],
            (float) $validated['longitude'],
            (float) $setting->latitude,
            (float) $setting->longitude
        );

        if ($distance > $setting->radius_meters) {
            return response()->json([
                'message' => "Anda berada di luar radius sekolah ({$distance} m; batas {$setting->radius_meters} m).",
            ], 422);
        }

        $attendance = Attendance::where('student_id', $student->id)
            ->whereDate('date', $today)
            ->where('schedule_id', $validated['schedule_id'] ?? null)
            ->first();

        if (! $attendance || ! $attendance->check_in_at) {
            return response()->json([
                'message' => 'Anda belum melakukan check-in hari ini.',
            ], 422);
        }

        if ($attendance->check_out_at) {
            return response()->json([
                'message' => 'Anda sudah melakukan check-out hari ini.',
            ], 422);
        }

        if ($student->device_id && $student->device_id !== $validated['device_id']) {
            return response()->json([
                'message' => 'Perangkat tidak sesuai dengan perangkat terdaftar.',
            ], 422);
        }

        $ext = $request->file('selfie')->getClientOriginalExtension() ?: 'webp';
        $filename = sprintf('%s_out_%s.%s', $student->nis, $now->format('His'), $ext);
        $selfiePath = $request->file('selfie')->storeAs("selfies/{$today}", $filename, 'local');

        $attendance->update([
            'check_out_at' => $now,
            'check_out_selfie_path' => $selfiePath,
        ]);

        ParentNotificationService::notify(
            $student,
            'Check-out Sekolah',
            "{$student->user->name} telah melakukan check-out pulang pada pukul {$now->format('H:i')} WIB.",
            'check_out'
        );

        return response()->json([
            'message' => "Check-out berhasil pada {$now->format('H:i')} WIB.",
            'attendance' => $attendance->fresh(),
        ]);
    }

    public function history(Request $request): JsonResponse
    {
        $student = $request->user()->student()->firstOrFail();
        $month = $request->query('month', now()->format('Y-m'));
        $start = Carbon::createFromFormat('Y-m', $month)->startOfMonth()->toDateString();
        $end = Carbon::createFromFormat('Y-m', $month)->endOfMonth()->toDateString();

        $records = Attendance::where('student_id', $student->id)
            ->whereNull('schedule_id')
            ->whereBetween('date', [$start, $end])
            ->orderByDesc('date')
            ->get();

        return response()->json([
            'month' => $month,
            'records' => $records,
        ]);
    }

    public function leaves(Request $request): JsonResponse
    {
        $student = $request->user()->student()->firstOrFail();

        $leaves = LeaveRequest::with('reviewer:id,name')
            ->where('student_id', $student->id)
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['leaves' => $leaves]);
    }

    public function submitLeave(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date_start' => ['required', 'date'],
            'date_end' => ['required', 'date', 'after_or_equal:date_start'],
            'type' => ['required', 'in:izin,sakit'],
            'reason' => ['required', 'string', 'min:5', 'max:500'],
            'attachment' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:2048'],
        ]);

        $student = $request->user()->student()->firstOrFail();
        $path = null;
        if ($request->hasFile('attachment')) {
            $path = $request->file('attachment')->store("leaves/{$student->nis}", 'local');
        }

        $leave = LeaveRequest::create([
            'student_id' => $student->id,
            'date_start' => $validated['date_start'],
            'date_end' => $validated['date_end'],
            'type' => $validated['type'],
            'reason' => $validated['reason'],
            'attachment_path' => $path,
            'status' => 'pending',
        ]);

        return response()->json([
            'message' => 'Pengajuan izin/sakit berhasil dikirim dan menunggu verifikasi Wali Kelas/Guru.',
            'leave' => $leave,
        ], 201);
    }
}
