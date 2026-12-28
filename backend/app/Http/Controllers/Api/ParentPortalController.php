<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\ParentNotification;
use App\Models\Student;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ParentPortalController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user();
        $today = Carbon::today()->toDateString();

        $children = Student::with(['user', 'schoolClass'])
            ->where('parent_id', $user->id)
            ->get()
            ->map(function (Student $child) use ($today) {
                $todayAtt = Attendance::where('student_id', $child->id)
                    ->whereDate('date', $today)
                    ->whereNull('schedule_id')
                    ->first();

                $monthStart = Carbon::now()->startOfMonth()->toDateString();
                $monthEnd = Carbon::now()->endOfMonth()->toDateString();
                $monthRecords = Attendance::where('student_id', $child->id)
                    ->whereNull('schedule_id')
                    ->whereBetween('date', [$monthStart, $monthEnd])
                    ->get();

                return [
                    'id' => $child->id,
                    'nis' => $child->nis,
                    'name' => $child->user->name,
                    'class_name' => $child->schoolClass?->name,
                    'today_attendance' => $todayAtt,
                    'monthly_summary' => [
                        'hadir' => $monthRecords->where('status', 'hadir')->count(),
                        'terlambat' => $monthRecords->where('status', 'terlambat')->count(),
                        'izin' => $monthRecords->where('status', 'izin')->count(),
                        'sakit' => $monthRecords->where('status', 'sakit')->count(),
                        'alpha' => $monthRecords->where('status', 'alpha')->count(),
                    ],
                ];
            });

        $notifications = ParentNotification::where('parent_user_id', $user->id)
            ->orderByDesc('created_at')
            ->limit(25)
            ->get();

        return response()->json([
            'today' => $today,
            'children' => $children,
            'notifications' => $notifications,
            'unread_count' => $notifications->where('is_read', false)->count(),
        ]);
    }

    public function childHistory(Request $request, int $studentId): JsonResponse
    {
        $student = Student::where('id', $studentId)
            ->where('parent_id', $request->user()->id)
            ->with(['user', 'schoolClass'])
            ->firstOrFail();

        $month = $request->query('month', now()->format('Y-m'));
        $start = Carbon::createFromFormat('Y-m', $month)->startOfMonth()->toDateString();
        $end = Carbon::createFromFormat('Y-m', $month)->endOfMonth()->toDateString();

        $records = Attendance::where('student_id', $student->id)
            ->whereNull('schedule_id')
            ->whereBetween('date', [$start, $end])
            ->orderByDesc('date')
            ->get();

        return response()->json([
            'student' => [
                'id' => $student->id,
                'nis' => $student->nis,
                'name' => $student->user->name,
                'class_name' => $student->schoolClass?->name,
            ],
            'month' => $month,
            'records' => $records,
        ]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $notifications = ParentNotification::where('parent_user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->limit(30)
            ->get();

        return response()->json([
            'notifications' => $notifications,
            'unread_count' => $notifications->where('is_read', false)->count(),
        ]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        ParentNotification::where('parent_user_id', $request->user()->id)
            ->where('is_read', false)
            ->update(['is_read' => true]);

        return response()->json(['message' => 'Semua notifikasi ditandai telah dibaca.']);
    }
}
