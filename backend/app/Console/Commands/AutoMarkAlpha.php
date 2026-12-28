<?php

namespace App\Console\Commands;

use App\Models\Attendance;
use App\Models\AttendanceLog;
use App\Models\Holiday;
use App\Models\LeaveRequest;
use App\Models\Role;
use App\Models\Student;
use App\Models\User;
use App\Services\ParentNotificationService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class AutoMarkAlpha extends Command
{
    protected $signature = 'attendance:auto-alpha {--date= : Tanggal target (YYYY-MM-DD)}';
    protected $description = 'Menandai alpha otomatis untuk siswa yang belum absen setelah jam sekolah berakhir';

    public function handle(): int
    {
        $date = $this->option('date') ? Carbon::parse($this->option('date')) : Carbon::today();
        $dateStr = $date->toDateString();

        if ($date->isWeekend()) {
            $this->info("Lewati {$dateStr}: akhir pekan.");
            return self::SUCCESS;
        }

        if (Holiday::whereDate('date', $dateStr)->exists()) {
            $this->info("Lewati {$dateStr}: hari libur sekolah.");
            return self::SUCCESS;
        }

        $systemAdminId = User::whereHas('role', fn ($q) => $q->where('name', Role::ADMIN))->value('id');
        $students = Student::with('user')->get();
        $markedCount = 0;

        foreach ($students as $student) {
            if (! $student->user?->is_active) {
                continue;
            }

            $exists = Attendance::where('student_id', $student->id)
                ->whereDate('date', $dateStr)
                ->whereNull('schedule_id')
                ->exists();

            if ($exists) {
                continue;
            }

            // Check approved leave covering this date
            $approvedLeave = LeaveRequest::where('student_id', $student->id)
                ->where('status', 'approved')
                ->whereDate('date_start', '<=', $dateStr)
                ->whereDate('date_end', '>=', $dateStr)
                ->first();

            $status = $approvedLeave ? $approvedLeave->type : 'alpha';
            $source = $approvedLeave ? 'leave_approved' : 'system_auto';

            $att = Attendance::create([
                'student_id' => $student->id,
                'date' => $dateStr,
                'status' => $status,
                'source' => $source,
                'notes' => $approvedLeave ? 'Izin/Sakit disetujui' : 'Auto-alpha oleh scheduler sistem',
            ]);

            if ($systemAdminId) {
                AttendanceLog::create([
                    'attendance_id' => $att->id,
                    'changed_by' => $systemAdminId,
                    'old_status' => null,
                    'new_status' => $status,
                    'reason' => 'Scheduler akhir hari sekolah',
                ]);
            }

            if ($status === 'alpha') {
                ParentNotificationService::notify(
                    $student,
                    'Peringatan Alpha',
                    "{$student->user->name} tercatat ALPHA pada tanggal {$dateStr} karena tidak melakukan check-in.",
                    'alpha'
                );
                $markedCount++;
            }
        }

        $this->info("Auto-alpha selesai untuk {$dateStr}. Total siswa ditandai alpha: {$markedCount}.");

        return self::SUCCESS;
    }
}
