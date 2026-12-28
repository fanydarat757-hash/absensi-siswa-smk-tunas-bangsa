<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\LeaveRequest;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class PrivateFileController extends Controller
{
    public function selfie(Request $request, int $attendanceId, string $type = 'in')
    {
        $attendance = Attendance::findOrFail($attendanceId);
        $path = $type === 'out' ? $attendance->check_out_selfie_path : $attendance->selfie_path;

        if (! $path || ! Storage::disk('local')->exists($path)) {
            abort(404, 'Foto selfie tidak ditemukan.');
        }

        return Storage::disk('local')->response($path);
    }

    public function leaveAttachment(Request $request, int $leaveId)
    {
        $leave = LeaveRequest::with('student')->findOrFail($leaveId);
        $user = $request->user();

        if ($user->hasRole(Role::STUDENT) && $leave->student->user_id !== $user->id) {
            abort(403, 'Akses ditolak.');
        }

        if (! $leave->attachment_path || ! Storage::disk('local')->exists($leave->attachment_path)) {
            abort(404, 'Lampiran tidak ditemukan.');
        }

        return Storage::disk('local')->response($leave->attachment_path);
    }
}
