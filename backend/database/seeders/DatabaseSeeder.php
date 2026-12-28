<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\Holiday;
use App\Models\Role;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\SchoolSetting;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $password = Hash::make('password');

        // 1. Roles
        $roles = collect([
            ['name' => Role::ADMIN, 'display_name' => 'Admin / TU'],
            ['name' => Role::TEACHER, 'display_name' => 'Guru / Wali Kelas'],
            ['name' => Role::STUDENT, 'display_name' => 'Siswa'],
            ['name' => Role::PARENT, 'display_name' => 'Orang Tua / Wali'],
        ])->mapWithKeys(function ($r) {
            $role = Role::firstOrCreate(['name' => $r['name']], ['display_name' => $r['display_name']]);
            return [$r['name'] => $role];
        });

        // 2. School Settings
        SchoolSetting::current();

        // 3. Admin / TU User
        User::create([
            'role_id' => $roles[Role::ADMIN]->id,
            'name' => 'Ust. M. Khsunul Aziz, S.Pd',
            'email' => 'admin@smktb.sch.id',
            'username' => 'admin',
            'phone' => '081200000001',
            'password' => $password,
            'is_active' => true,
        ]);

        // 4. Academic Year
        $academicYear = AcademicYear::create([
            'name' => '2026/2027',
            'semester' => 'ganjil',
            'start_date' => '2026-07-13',
            'end_date' => '2026-12-20',
            'is_active' => true,
        ]);

        // 5. Teachers
        $teacherUser1 = User::create([
            'role_id' => $roles[Role::TEACHER]->id,
            'name' => 'Budi Santoso, S.Kom',
            'email' => 'budi.guru@smktb.sch.id',
            'username' => '198501012010011001',
            'phone' => '081211112222',
            'password' => $password,
        ]);
        $teacher1 = Teacher::create([
            'user_id' => $teacherUser1->id,
            'nip' => '198501012010011001',
            'phone' => '081211112222',
            'subject_specialty' => 'Teknik Komputer & Jaringan',
        ]);

        $teacherUser2 = User::create([
            'role_id' => $roles[Role::TEACHER]->id,
            'name' => 'Siti Aminah, S.Pd',
            'email' => 'siti.guru@smktb.sch.id',
            'username' => '198803122012012002',
            'phone' => '081233334444',
            'password' => $password,
        ]);
        $teacher2 = Teacher::create([
            'user_id' => $teacherUser2->id,
            'nip' => '198803122012012002',
            'phone' => '081233334444',
            'subject_specialty' => 'Teknik Sepeda Motor',
        ]);

        // 6. Classes (X, XI, XII — TSM & TKJ)
        $classDefs = [
            'X TSM'   => ['grade_level' => 'X',   'major' => 'TSM', 'teacher' => $teacher2->id],
            'X TKJ'   => ['grade_level' => 'X',   'major' => 'TKJ', 'teacher' => $teacher1->id],
            'XI TSM'  => ['grade_level' => 'XI',  'major' => 'TSM', 'teacher' => $teacher2->id],
            'XI TKJ'  => ['grade_level' => 'XI',  'major' => 'TKJ', 'teacher' => $teacher1->id],
            'XII TSM' => ['grade_level' => 'XII', 'major' => 'TSM', 'teacher' => $teacher2->id],
            'XII TKJ' => ['grade_level' => 'XII', 'major' => 'TKJ', 'teacher' => $teacher1->id],
        ];

        $classes = [];
        foreach ($classDefs as $name => $meta) {
            $classes[$name] = SchoolClass::create([
                'name' => $name,
                'grade_level' => $meta['grade_level'],
                'major' => $meta['major'],
                'academic_year_id' => $academicYear->id,
                'homeroom_teacher_id' => $meta['teacher'],
            ]);
        }

        // 7. Sample Parent linked to first student
        $parent1 = User::create([
            'role_id' => $roles[Role::PARENT]->id,
            'name' => 'Orang Tua Arif Dwi P.',
            'email' => 'ortu.arif@smktb.sch.id',
            'username' => 'ortu.arif',
            'phone' => '081355556666',
            'password' => $password,
        ]);

        // 8. Real Students Data per Class
        $studentsByClass = [
            'X TSM' => [
                ['ARIF DWI P.', 'L'],
                ['ASIFA RAMA D.', 'L'],
                ['DANDI SETIAWAN', 'L'],
                ['FAIZ ALFARIZI', 'L'],
                ['FERDI CHANDRA', 'L'],
                ['HANIF AYYASI', 'L'],
                ['MARTIN DIKA FERIYO', 'L'],
                ['NIKO RADIKA RAHMANDA', 'L'],
                ['RAFI ALVA P.', 'L'],
                ['ROMI SETIAWAN', 'L'],
                ['ZAIM JAMBLUS SYAIR', 'L'],
                ['AGENG CHANDRA WIJAYA', 'L'],
            ],
            'X TKJ' => [
                ['ABDI RAMASYA W.', 'L'],
                ['CITRA AYU SAFITRI', 'P'],
                ['DARFAN SAPUTRA', 'L'],
                ['DARFIN SETIAWAN', 'L'],
                ['ARUN SAPUTRA', 'L'],
                ['JOVIANTO PELANDO SIHALOHO', 'L'],
                ['MAULANA ARDIANSAH', 'L'],
                ['MELINDA', 'P'],
                ['OLIVIA RIRIN PERMATA HATI', 'P'],
                ['SALSABILLA SIFA R.', 'P'],
                ['SINTIA RAHMAWATI', 'P'],
                ['SUMIYATI', 'P'],
                ['YUNATAN PURBA', 'L'],
            ],
            'XI TSM' => [
                ['ABANG DARMAWAN', 'L'],
                ['AFGAN NARDIA NATA', 'L'],
                ['Aldan Rahmadani', 'L'],
                ['EXSA RAMADANI', 'L'],
                ['FAJAR NURFIRMANSYAH', 'L'],
                ['Fardan Khoiru azzam', 'L'],
                ['FATIH BAYU AJI', 'L'],
                ['MANDALA PUTRA', 'L'],
                ['MAS KHOIRU ZAMAN', 'L'],
                ['MUHAMAD ERLANGGA SAPUTRA', 'L'],
                ['MUHAMAD HAFID SAFII', 'L'],
                ['MUHAMMAD HERU RENZILI', 'L'],
                ['Tegar Adistian', 'L'],
                ['VE. AKBAR', 'L'],
                ['Bagus tri', 'L'],
            ],
            'XI TKJ' => [
                ['Mahardika Rafi Asyhab', 'L'],
                ['REVA AMELIYA', 'P'],
                ['SAFA AULIYA BALQIS', 'P'],
                ['SELY INDRIYANA PUTRI', 'P'],
                ['Putri Devita', 'P'],
            ],
            'XII TSM' => [
                ['Adam Wahyu Hidayat', 'L'],
                ['AGUNG BUDIYANTO', 'L'],
                ['ALFIAN SAPUTRA', 'L'],
                ['FAHRI AKBAR SYAH PUTRA', 'L'],
                ['FAHRI ARYANT WIGUNA', 'L'],
                ['GUSTIAR DWI ARDIANSYAH', 'L'],
                ['HADI JAYA KESUMA', 'L'],
                ['HAFIZ ILHAM RAFASHA', 'L'],
                ['KHILDANIL MUKHLADUN', 'L'],
                ['MOKHAMAD DINO', 'L'],
                ['MUHAMMAD LUKI SAFEI', 'L'],
                ['RIFA NUR AZIZ', 'L'],
            ],
            'XII TKJ' => [
                ['ANDHIKA CANDRA PRATAMA', 'L'],
                ['AZAHRA AULIA MEZA CITRA', 'P'],
                ['FEBRIAN ALFITYAH', 'L'],
                ['JUWITA SARI', 'P'],
                ['KARISA RIFMADONA', 'P'],
                ['KEVIN ANANDA ADITIYA', 'L'],
                ['LUTVY ALFARIZY', 'L'],
                ['MAULINDA MALAHANINGRUM', 'P'],
                ['REHAN ADI PUTRA', 'L'],
                ['UMI SAKINAH', 'P'],
            ],
        ];

        $counter = 1;
        foreach ($studentsByClass as $className => $list) {
            $classId = $classes[$className]->id;
            foreach ($list as [$fullName, $gender]) {
                $nis = sprintf('2026%04d', $counter);
                $email = "siswa{$nis}@smktb.sch.id";

                $u = User::create([
                    'role_id' => $roles[Role::STUDENT]->id,
                    'name' => $fullName,
                    'email' => $email,
                    'username' => $nis,
                    'password' => $password,
                    'is_active' => true,
                ]);

                Student::create([
                    'user_id' => $u->id,
                    'nis' => $nis,
                    'nisn' => '008' . $nis,
                    'class_id' => $classId,
                    'parent_id' => $counter === 1 ? $parent1->id : null,
                    'gender' => $gender,
                ]);

                $counter++;
            }
        }

        // 9. Schedules (Mon-Fri)
        foreach ([1, 2, 3, 4, 5] as $day) {
            foreach ($classes as $name => $cls) {
                Schedule::create([
                    'academic_year_id' => $academicYear->id,
                    'class_id' => $cls->id,
                    'teacher_id' => $cls->homeroom_teacher_id,
                    'subject_name' => $cls->major === 'TSM' ? 'Teknik Sepeda Motor' : 'Teknik Komputer & Jaringan',
                    'day_of_week' => $day,
                    'start_time' => '07:00:00',
                    'end_time' => '15:00:00',
                    'is_active' => true,
                ]);
            }
        }

        // 10. Holidays
        Holiday::create([
            'date' => Carbon::today()->addDays(14)->toDateString(),
            'name' => 'Libur Akhir Semester Ganjil',
            'description' => 'Libur resmi kalender pendidikan sekolah.',
        ]);
    }
}
