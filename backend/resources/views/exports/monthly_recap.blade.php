<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekap Absensi Siswa</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1e293b; }
        .header { text-align: center; margin-bottom: 16px; border-bottom: 2px solid #0f172a; padding-bottom: 10px; }
        .header h2 { margin: 0; font-size: 15px; text-transform: uppercase; }
        .header p { margin: 3px 0 0; font-size: 11px; color: #475569; }
        .meta { margin-bottom: 12px; font-size: 11px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 5px; text-align: center; }
        th { background-color: #0f172a; color: #ffffff; font-size: 10px; }
        td.left { text-align: left; }
        tr:nth-child(even) { background-color: #f8fafc; }
        .footer { margin-top: 24px; text-align: right; font-size: 11px; }
    </style>
</head>
<body>
    <div class="header">
        <h2>{{ $school->school_name }}</h2>
        <p>{{ $school->school_address }}</p>
        <p><strong>REKAPITULASI KEHADIRAN SISWA BULANAN</strong></p>
    </div>

    <div class="meta">
        <strong>Kelas:</strong> {{ $school_class->name }} &nbsp;&nbsp;|&nbsp;&nbsp;
        <strong>Periode:</strong> {{ $month_label }} &nbsp;&nbsp;|&nbsp;&nbsp;
        <strong>Wali Kelas:</strong> {{ $school_class->homeroomTeacher?->user?->name ?? '-' }}
    </div>

    <table>
        <thead>
            <tr>
                <th style="width: 28px;">No</th>
                <th style="width: 75px;">NIS</th>
                <th>Nama Siswa</th>
                <th style="width: 28px;">L/P</th>
                <th style="width: 45px;">Hadir</th>
                <th style="width: 55px;">Terlambat</th>
                <th style="width: 40px;">Izin</th>
                <th style="width: 40px;">Sakit</th>
                <th style="width: 45px;">Alpha</th>
                <th style="width: 52px;">% Hadir</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $row)
                <tr>
                    <td>{{ $row['no'] }}</td>
                    <td>{{ $row['nis'] }}</td>
                    <td class="left">{{ $row['name'] }}</td>
                    <td>{{ $row['gender'] }}</td>
                    <td>{{ $row['hadir'] }}</td>
                    <td>{{ $row['terlambat'] }}</td>
                    <td>{{ $row['izin'] }}</td>
                    <td>{{ $row['sakit'] }}</td>
                    <td>{{ $row['alpha'] }}</td>
                    <td>{{ $row['present_rate'] }}%</td>
                </tr>
            @empty
                <tr>
                    <td colspan="10">Tidak ada data siswa.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="footer">
        Dicetak pada {{ now()->format('d/m/Y H:i') }} WIB
    </div>
</body>
</html>
