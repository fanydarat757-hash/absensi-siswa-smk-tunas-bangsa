<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\SchoolClass;
use App\Models\SchoolSetting;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AttendancePortalTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_separated_role_login_rejects_mismatched_roles(): void
    {
        // Teacher trying student login -> 403
        $this->postJson('/api/auth/student/login', [
            'identifier' => 'budi.guru@smktb.sch.id',
            'password' => 'password',
        ])->assertStatus(403);

        // Student trying admin login -> 403
        $this->postJson('/api/auth/admin/login', [
            'identifier' => 'siswa20260001@smktb.sch.id',
            'password' => 'password',
        ])->assertStatus(403);

        // Valid student login -> 200
        $this->postJson('/api/auth/student/login', [
            'identifier' => 'siswa20260001@smktb.sch.id',
            'password' => 'password',
        ])->assertStatus(200)->assertJsonStructure(['token', 'user' => ['role']]);
    }

    public function test_rbac_blocks_cross_portal_access(): void
    {
        $studentUser = User::where('email', 'siswa20260001@smktb.sch.id')->first();
        $this->actingAs($studentUser, 'sanctum')
            ->getJson('/api/teacher/dashboard')
            ->assertStatus(403);

        $this->actingAs($studentUser, 'sanctum')
            ->getJson('/api/admin/dashboard')
            ->assertStatus(403);
    }

    public function test_student_gps_selfie_anticheat_and_device_binding(): void
    {
        Storage::fake('local');
        $setting = SchoolSetting::current();
        $student1 = User::where('email', 'siswa20260001@smktb.sch.id')->first();
        $student2 = User::where('email', 'siswa20260002@smktb.sch.id')->first();

        // 1. Reject low GPS accuracy (> 50m)
        $this->actingAs($student1, 'sanctum')->postJson('/api/student/check-in', [
            'latitude' => $setting->latitude,
            'longitude' => $setting->longitude,
            'gps_accuracy' => 85,
            'device_id' => 'DEV-TEST-001',
            'selfie' => UploadedFile::fake()->image('selfie.jpg', 400, 500),
        ])->assertStatus(422);

        // 2. Reject outside geofence radius
        $this->actingAs($student1, 'sanctum')->postJson('/api/student/check-in', [
            'latitude' => $setting->latitude + 0.01, // ~1.1 km away
            'longitude' => $setting->longitude,
            'gps_accuracy' => 12,
            'device_id' => 'DEV-TEST-001',
            'selfie' => UploadedFile::fake()->image('selfie.jpg', 400, 500),
        ])->assertStatus(422);

        // 3. Valid check-in inside radius
        $res = $this->actingAs($student1, 'sanctum')->postJson('/api/student/check-in', [
            'latitude' => $setting->latitude,
            'longitude' => $setting->longitude,
            'gps_accuracy' => 10,
            'device_id' => 'DEV-TEST-001',
            'selfie' => UploadedFile::fake()->image('selfie.jpg', 400, 500),
        ]);
        $res->assertStatus(201);

        $attendanceId = $res->json('attendance.id');
        $att = Attendance::find($attendanceId);
        Storage::disk('local')->assertExists($att->selfie_path);

        // 4. Device binding blocks second student using same device_id today
        $this->actingAs($student2, 'sanctum')->postJson('/api/student/check-in', [
            'latitude' => $setting->latitude,
            'longitude' => $setting->longitude,
            'gps_accuracy' => 10,
            'device_id' => 'DEV-TEST-001',
            'selfie' => UploadedFile::fake()->image('selfie2.jpg', 400, 500),
        ])->assertStatus(422);

        // 5. Private selfie endpoint blocks student, allows teacher
        $this->actingAs($student1, 'sanctum')
            ->get("/api/files/selfie/{$attendanceId}/in")
            ->assertStatus(403);

        $teacherUser = User::where('email', 'budi.guru@smktb.sch.id')->first();
        $this->actingAs($teacherUser, 'sanctum')
            ->get("/api/files/selfie/{$attendanceId}/in")
            ->assertStatus(200);
    }

    public function test_teacher_manual_attendance_creates_log_and_parent_notification(): void
    {
        $teacherUser = User::where('email', 'budi.guru@smktb.sch.id')->first();
        $student = Student::where('nis', '20260001')->first();

        $this->actingAs($teacherUser, 'sanctum')->postJson('/api/teacher/attendances/manual', [
            'student_id' => $student->id,
            'date' => now()->toDateString(),
            'status' => 'izin',
            'notes' => 'HP tertinggal, izin kegiatan lomba',
        ])->assertStatus(200);

        $this->assertDatabaseHas('attendance_logs', [
            'changed_by' => $teacherUser->id,
            'new_status' => 'izin',
        ]);

        $this->assertDatabaseHas('parent_notifications', [
            'student_id' => $student->id,
            'parent_user_id' => $student->parent_id,
        ]);
    }

    public function test_admin_can_export_pdf_and_xlsx(): void
    {
        $admin = User::where('email', 'admin@smktb.sch.id')->first();
        $class = SchoolClass::first();
        $month = now()->format('Y-m');

        $this->actingAs($admin, 'sanctum')
            ->get("/api/admin/recap/export?class_id={$class->id}&month={$month}&format=pdf")
            ->assertStatus(200);

        $this->actingAs($admin, 'sanctum')
            ->get("/api/admin/recap/export?class_id={$class->id}&month={$month}&format=xlsx")
            ->assertStatus(200);

        // Teacher can also export PDF & XLSX
        $teacherUser = User::where('email', 'budi.guru@smktb.sch.id')->first();
        $this->actingAs($teacherUser, 'sanctum')
            ->get("/api/teacher/recap/export?class_id={$class->id}&month={$month}&format=pdf")
            ->assertStatus(200);
        $this->actingAs($teacherUser, 'sanctum')
            ->get("/api/teacher/recap/export?class_id={$class->id}&month={$month}&format=xlsx")
            ->assertStatus(200);
    }

    public function test_admin_can_bulk_import_students_from_csv(): void
    {
        $admin = User::where('email', 'admin@smktb.sch.id')->first();
        $class = SchoolClass::first();

        $csv = "nis,name,email,class_name,gender,phone\n"
            . "20268801,Siswa Import 1,import1@smktb.sch.id,{$class->name},L,081111111\n"
            . "20268802,Siswa Import 2,import2@smktb.sch.id,{$class->name},P,082222222\n";

        $file = UploadedFile::fake()->createWithContent('students.csv', $csv);

        $this->actingAs($admin, 'sanctum')
            ->post('/api/admin/students/import', ['file' => $file])
            ->assertStatus(200)
            ->assertJsonPath('imported_count', 2);

        $this->assertDatabaseHas('students', ['nis' => '20268801']);
        $this->assertDatabaseHas('students', ['nis' => '20268802']);
    }

    public function test_separated_self_registration_for_student_teacher_parent(): void
    {
        $class = SchoolClass::first();

        // Student self-registration
        $this->postJson('/api/auth/student/register', [
            'name' => 'Siswa Baru',
            'email' => 'baru.siswa@smktb.sch.id',
            'nis' => '20269999',
            'class_id' => $class->id,
            'gender' => 'L',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ])->assertStatus(201)->assertJsonPath('user.role', 'student');

        // Teacher self-registration (reject invalid code, allow valid code)
        $this->postJson('/api/auth/teacher/register', [
            'name' => 'Guru Baru',
            'email' => 'baru.guru@smktb.sch.id',
            'subject_specialty' => 'Matematika',
            'registration_code' => 'WRONG-CODE',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ])->assertStatus(422);

        $this->postJson('/api/auth/teacher/register', [
            'name' => 'Guru Baru',
            'email' => 'baru.guru@smktb.sch.id',
            'subject_specialty' => 'Matematika',
            'registration_code' => 'SMKTB-GURU-2026',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ])->assertStatus(201)->assertJsonPath('user.role', 'teacher');

        // Parent self-registration linking child NIS
        $this->postJson('/api/auth/parent/register', [
            'name' => 'Ortu Siswa Baru',
            'email' => 'baru.ortu@smktb.sch.id',
            'child_nis' => '20269999',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ])->assertStatus(201)->assertJsonPath('user.role', 'parent');

        $this->assertDatabaseHas('students', [
            'nis' => '20269999',
            'parent_id' => User::where('email', 'baru.ortu@smktb.sch.id')->value('id'),
        ]);

        // Admin self-registration
        $adminRes = $this->postJson('/api/auth/admin/register', [
            'name' => 'Admin Baru',
            'email' => 'baru.admin@smktb.sch.id',
            'username' => 'admin.baru',
            'registration_code' => 'SMKTB-ADMIN-2026',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ])->assertStatus(201)->assertJsonPath('user.role', 'admin');

        // Forgot & Reset Password
        $forgotRes = $this->postJson('/api/auth/forgot-password', [
            'email' => 'baru.admin@smktb.sch.id',
        ])->assertStatus(200);

        $resetToken = $forgotRes->json('dev_reset_token');
        $this->postJson('/api/auth/reset-password', [
            'email' => 'baru.admin@smktb.sch.id',
            'token' => $resetToken,
            'password' => 'newpass123',
            'password_confirmation' => 'newpass123',
        ])->assertStatus(200);

        // Profile update for authenticated user
        $adminUser = User::where('email', 'baru.admin@smktb.sch.id')->first();
        $this->actingAs($adminUser, 'sanctum')
            ->putJson('/api/auth/profile', [
                'name' => 'Admin Baru Updated',
                'email' => 'baru.admin@smktb.sch.id',
                'username' => 'admin.baru',
                'phone' => '08123456789',
            ])
            ->assertStatus(200)
            ->assertJsonPath('user.name', 'Admin Baru Updated');
    }

    public function test_teacher_mark_all_present_and_cron_endpoint(): void
    {
        $teacherUser = User::where('email', 'budi.guru@smktb.sch.id')->first();
        $class = SchoolClass::where('name', 'X TSM')->first();

        $this->actingAs($teacherUser, 'sanctum')
            ->postJson("/api/teacher/classes/{$class->id}/mark-all-present", [
                'date' => now()->toDateString(),
            ])
            ->assertStatus(200)
            ->assertJsonPath('marked_count', 12);

        $this->getJson('/api/cron/run?secret=wrong')->assertStatus(401);
        $this->getJson('/api/cron/run?secret=smktb-cron-secret')
            ->assertStatus(200)
            ->assertJsonPath('status', 'ok');
    }
}
