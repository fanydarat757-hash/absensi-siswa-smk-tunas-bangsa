<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\SchoolClass;
use App\Models\SchoolSetting;
use App\Models\Student;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RecapExportService
{
    public function buildMonthlyRecap(int $classId, string $month): array
    {
        $schoolClass = SchoolClass::with(['academicYear', 'homeroomTeacher.user'])->findOrFail($classId);
        $start = Carbon::createFromFormat('Y-m', $month)->startOfMonth();
        $end = $start->copy()->endOfMonth();

        $students = Student::with('user')
            ->where('class_id', $classId)
            ->orderBy('nis')
            ->get();

        $attendances = Attendance::whereIn('student_id', $students->pluck('id'))
            ->whereBetween('date', [$start->toDateString(), $end->toDateString()])
            ->whereNull('schedule_id')
            ->get()
            ->groupBy('student_id');

        $rows = $students->map(function (Student $student, int $index) use ($attendances) {
            $records = $attendances->get($student->id, collect());
            $hadir = $records->where('status', 'hadir')->count();
            $terlambat = $records->where('status', 'terlambat')->count();
            $izin = $records->where('status', 'izin')->count();
            $sakit = $records->where('status', 'sakit')->count();
            $alpha = $records->where('status', 'alpha')->count();
            $total = $records->count();
            $presentRate = $total > 0 ? round((($hadir + $terlambat) / $total) * 100, 1) : 0;

            return [
                'no' => $index + 1,
                'student_id' => $student->id,
                'nis' => $student->nis,
                'name' => $student->user->name,
                'gender' => $student->gender,
                'hadir' => $hadir,
                'terlambat' => $terlambat,
                'izin' => $izin,
                'sakit' => $sakit,
                'alpha' => $alpha,
                'total' => $total,
                'present_rate' => $presentRate,
            ];
        })->values()->all();

        return [
            'school' => SchoolSetting::current(),
            'school_class' => $schoolClass,
            'month' => $month,
            'month_label' => $start->translatedFormat('F Y'),
            'rows' => $rows,
        ];
    }

    public function exportPdf(int $classId, string $month)
    {
        $data = $this->buildMonthlyRecap($classId, $month);
        $pdf = Pdf::loadView('exports.monthly_recap', $data)->setPaper('a4', 'portrait');
        $filename = sprintf('rekap-absensi-%s-%s.pdf', str_replace(' ', '-', strtolower($data['school_class']->name)), $month);

        return $pdf->download($filename);
    }

    public function exportXlsx(int $classId, string $month): StreamedResponse
    {
        $data = $this->buildMonthlyRecap($classId, $month);
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Rekap Absensi');

        $sheet->setCellValue('A1', strtoupper($data['school']->school_name));
        $sheet->setCellValue('A2', 'REKAPITULASI KEHADIRAN SISWA BULANAN');
        $sheet->setCellValue('A3', 'Kelas: ' . $data['school_class']->name . ' | Periode: ' . $data['month_label']);

        $sheet->mergeCells('A1:J1');
        $sheet->mergeCells('A2:J2');
        $sheet->mergeCells('A3:J3');
        $sheet->getStyle('A1:A2')->getFont()->setBold(true)->setSize(13);

        $headers = ['No', 'NIS', 'Nama Siswa', 'L/P', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpha', '% Hadir'];
        $col = 'A';
        foreach ($headers as $h) {
            $sheet->setCellValue($col . '5', $h);
            $col++;
        }

        $sheet->getStyle('A5:J5')->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '0F172A']],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER],
        ]);

        $rowNum = 6;
        foreach ($data['rows'] as $row) {
            $sheet->setCellValue('A' . $rowNum, $row['no']);
            $sheet->setCellValue('B' . $rowNum, $row['nis']);
            $sheet->setCellValue('C' . $rowNum, $row['name']);
            $sheet->setCellValue('D' . $rowNum, $row['gender']);
            $sheet->setCellValue('E' . $rowNum, $row['hadir']);
            $sheet->setCellValue('F' . $rowNum, $row['terlambat']);
            $sheet->setCellValue('G' . $rowNum, $row['izin']);
            $sheet->setCellValue('H' . $rowNum, $row['sakit']);
            $sheet->setCellValue('I' . $rowNum, $row['alpha']);
            $sheet->setCellValue('J' . $rowNum, $row['present_rate'] . '%');
            $rowNum++;
        }

        $lastRow = max(5, $rowNum - 1);
        $sheet->getStyle("A5:J{$lastRow}")->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN);

        foreach (range('A', 'J') as $columnID) {
            $sheet->getColumnDimension($columnID)->setAutoSize(true);
        }

        $filename = sprintf('rekap-absensi-%s-%s.xlsx', str_replace(' ', '-', strtolower($data['school_class']->name)), $month);
        $writer = new Xlsx($spreadsheet);

        return response()->streamDownload(function () use ($writer) {
            $writer->save('php://output');
        }, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }
}
