<?php

namespace App\Console\Commands;

use App\Models\Attendance;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class CleanupOldSelfies extends Command
{
    protected $signature = 'attendance:cleanup-selfies {--days=180 : Usia maksimal foto dalam hari (default 1 semester / 180 hari)}';
    protected $description = 'Menghapus file foto selfie siswa yang usianya lebih dari 1 semester tanpa menghapus data rekap kehadiran';

    public function handle(): int
    {
        $days = (int) $this->option('days');
        $cutoff = Carbon::today()->subDays($days)->toDateString();

        $records = Attendance::where('date', '<', $cutoff)
            ->where(function ($q) {
                $q->whereNotNull('selfie_path')->orWhereNotNull('check_out_selfie_path');
            })
            ->get();

        $deletedFiles = 0;
        foreach ($records as $att) {
            if ($att->selfie_path && Storage::disk('local')->exists($att->selfie_path)) {
                Storage::disk('local')->delete($att->selfie_path);
                $deletedFiles++;
            }
            if ($att->check_out_selfie_path && Storage::disk('local')->exists($att->check_out_selfie_path)) {
                Storage::disk('local')->delete($att->check_out_selfie_path);
                $deletedFiles++;
            }
            $att->update([
                'selfie_path' => null,
                'check_out_selfie_path' => null,
            ]);
        }

        $this->info("Cleanup selesai. {$deletedFiles} file selfie lebih lama dari {$days} hari dihapus (data rekap tetap utuh).");

        return self::SUCCESS;
    }
}
