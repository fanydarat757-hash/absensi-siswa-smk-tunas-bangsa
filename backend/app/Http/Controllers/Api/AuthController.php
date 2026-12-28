<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Role;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function studentLogin(Request $request): JsonResponse
    {
        return $this->loginForRole($request, Role::STUDENT, 'Portal Siswa');
    }

    public function teacherLogin(Request $request): JsonResponse
    {
        return $this->loginForRole($request, Role::TEACHER, 'Portal Guru / Wali Kelas');
    }

    public function adminLogin(Request $request): JsonResponse
    {
        return $this->loginForRole($request, Role::ADMIN, 'Portal Admin / TU');
    }

    public function parentLogin(Request $request): JsonResponse
    {
        return $this->loginForRole($request, Role::PARENT, 'Portal Orang Tua');
    }

    public function publicClasses(): JsonResponse
    {
        return response()->json([
            'academic_years' => AcademicYear::orderByDesc('is_active')
                ->orderByDesc('id')
                ->get(['id', 'name', 'semester', 'is_active']),
            'classes' => SchoolClass::with('academicYear:id,name,semester,is_active')
                ->orderBy('name')
                ->get(['id', 'name', 'grade_level', 'major', 'academic_year_id']),
        ]);
    }

    public function studentRegister(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email'],
            'nis' => ['required', 'string', 'max:32', 'unique:students,nis'],
            'class_id' => ['required', 'exists:classes,id'],
            'gender' => ['required', 'in:L,P'],
            'phone' => ['nullable', 'string', 'max:25'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ]);

        $roleId = Role::where('name', Role::STUDENT)->value('id');

        $user = DB::transaction(function () use ($validated, $roleId) {
            $u = User::create([
                'role_id' => $roleId,
                'name' => $validated['name'],
                'email' => $validated['email'],
                'username' => $validated['nis'],
                'phone' => $validated['phone'] ?? null,
                'password' => Hash::make($validated['password']),
                'is_active' => true,
            ]);

            Student::create([
                'user_id' => $u->id,
                'nis' => $validated['nis'],
                'class_id' => $validated['class_id'],
                'gender' => $validated['gender'],
                'phone' => $validated['phone'] ?? null,
            ]);

            return $u;
        });

        $user->load(['role', 'student.schoolClass', 'teacher']);
        $token = $user->createToken('student-portal', [Role::STUDENT])->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->formatUser($user),
        ], 201);
    }

    public function teacherRegister(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email'],
            'nip' => ['nullable', 'string', 'max:32', 'unique:teachers,nip'],
            'subject_specialty' => ['nullable', 'string', 'max:100'],
            'phone' => ['nullable', 'string', 'max:25'],
            'registration_code' => ['required', 'string'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ]);

        $expectedCode = env('TEACHER_REG_CODE', 'SMKTB-GURU-2026');
        if ($validated['registration_code'] !== $expectedCode) {
            return response()->json(['message' => 'Kode registrasi guru tidak valid.'], 422);
        }

        $roleId = Role::where('name', Role::TEACHER)->value('id');

        $user = DB::transaction(function () use ($validated, $roleId) {
            $u = User::create([
                'role_id' => $roleId,
                'name' => $validated['name'],
                'email' => $validated['email'],
                'username' => ! empty($validated['nip']) ? $validated['nip'] : $validated['email'],
                'phone' => $validated['phone'] ?? null,
                'password' => Hash::make($validated['password']),
                'is_active' => true,
            ]);

            Teacher::create([
                'user_id' => $u->id,
                'nip' => $validated['nip'] ?? null,
                'phone' => $validated['phone'] ?? null,
                'subject_specialty' => $validated['subject_specialty'] ?? null,
            ]);

            return $u;
        });

        $user->load(['role', 'student.schoolClass', 'teacher']);
        $token = $user->createToken('teacher-portal', [Role::TEACHER])->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->formatUser($user),
        ], 201);
    }

    public function parentRegister(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:25'],
            'child_nis' => ['nullable', 'string', 'exists:students,nis'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ]);

        $roleId = Role::where('name', Role::PARENT)->value('id');

        $user = DB::transaction(function () use ($validated, $roleId) {
            $u = User::create([
                'role_id' => $roleId,
                'name' => $validated['name'],
                'email' => $validated['email'],
                'username' => $validated['email'],
                'phone' => $validated['phone'] ?? null,
                'password' => Hash::make($validated['password']),
                'is_active' => true,
            ]);

            if (! empty($validated['child_nis'])) {
                Student::where('nis', $validated['child_nis'])
                    ->whereNull('parent_id')
                    ->update(['parent_id' => $u->id]);
            }

            return $u;
        });

        $user->load(['role', 'student.schoolClass', 'teacher']);
        $token = $user->createToken('parent-portal', [Role::PARENT])->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->formatUser($user),
        ], 201);
    }

    public function adminRegister(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email'],
            'username' => ['nullable', 'string', 'max:64', 'unique:users,username'],
            'phone' => ['nullable', 'string', 'max:25'],
            'registration_code' => ['required', 'string'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ]);

        $expectedCode = env('ADMIN_REG_CODE', 'SMKTB-ADMIN-2026');
        if ($validated['registration_code'] !== $expectedCode) {
            return response()->json(['message' => 'Kode registrasi Admin/TU tidak valid.'], 422);
        }

        $roleId = Role::where('name', Role::ADMIN)->value('id');

        $user = User::create([
            'role_id' => $roleId,
            'name' => $validated['name'],
            'email' => $validated['email'],
            'username' => ! empty($validated['username']) ? $validated['username'] : $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => Hash::make($validated['password']),
            'is_active' => true,
        ]);

        $user->load(['role', 'student.schoolClass', 'teacher']);
        $token = $user->createToken('admin-portal', [Role::ADMIN])->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->formatUser($user),
        ], 201);
    }

    private function loginForRole(Request $request, string $expectedRole, string $portalName): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $identifier = trim($validated['identifier']);

        $user = User::with(['role', 'student.schoolClass', 'teacher'])
            ->where('email', $identifier)
            ->orWhere('username', $identifier)
            ->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'Email/NIS/NIP atau password salah.',
            ], 401);
        }

        if (! $user->is_active) {
            return response()->json([
                'message' => 'Akun Anda dinonaktifkan. Hubungi Admin/TU.',
            ], 403);
        }

        if (! $user->hasRole($expectedRole)) {
            return response()->json([
                'message' => "Akses ditolak: akun ini tidak terdaftar untuk {$portalName}.",
            ], 403);
        }

        // Revoke old tokens for cleaner single-portal session or issue scoped token
        $token = $user->createToken($expectedRole . '-portal', [$expectedRole])->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->formatUser($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load(['role', 'student.schoolClass', 'teacher', 'children.schoolClass']);

        return response()->json([
            'user' => $this->formatUser($user),
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user()->load(['role', 'student', 'teacher']);

        $rules = [
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'unique:users,email,' . $user->id],
            'phone' => ['nullable', 'string', 'max:25'],
            'password' => ['nullable', 'string', 'min:6', 'confirmed'],
        ];

        if ($user->hasRole(Role::STUDENT) && $user->student) {
            $rules['nis'] = ['required', 'string', 'max:32', 'unique:students,nis,' . $user->student->id];
            $rules['nisn'] = ['nullable', 'string', 'max:32', 'unique:students,nisn,' . $user->student->id];
            $rules['class_id'] = ['required', 'exists:classes,id'];
            $rules['gender'] = ['required', 'in:L,P'];
        } elseif ($user->hasRole(Role::TEACHER) && $user->teacher) {
            $rules['nip'] = ['nullable', 'string', 'max:32', 'unique:teachers,nip,' . $user->teacher->id];
            $rules['subject_specialty'] = ['nullable', 'string', 'max:100'];
        } elseif ($user->hasRole(Role::ADMIN)) {
            $rules['username'] = ['nullable', 'string', 'max:64', 'unique:users,username,' . $user->id];
        } elseif ($user->hasRole(Role::PARENT)) {
            $rules['child_nis'] = ['nullable', 'string', 'exists:students,nis'];
        }

        $validated = $request->validate($rules);

        DB::transaction(function () use ($user, $validated) {
            $userData = [
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'] ?? null,
            ];

            if ($user->hasRole(Role::STUDENT) && $user->student) {
                $userData['username'] = $validated['nis'];
            } elseif ($user->hasRole(Role::ADMIN) && array_key_exists('username', $validated)) {
                $userData['username'] = ! empty($validated['username']) ? $validated['username'] : $validated['email'];
            }

            if (! empty($validated['password'])) {
                $userData['password'] = Hash::make($validated['password']);
            }

            $user->update($userData);

            if ($user->hasRole(Role::STUDENT) && $user->student) {
                $user->student->update([
                    'nis' => $validated['nis'],
                    'nisn' => $validated['nisn'] ?? null,
                    'class_id' => $validated['class_id'],
                    'gender' => $validated['gender'],
                    'phone' => $validated['phone'] ?? null,
                ]);
            } elseif ($user->hasRole(Role::TEACHER) && $user->teacher) {
                $user->teacher->update([
                    'nip' => $validated['nip'] ?? null,
                    'subject_specialty' => $validated['subject_specialty'] ?? null,
                    'phone' => $validated['phone'] ?? null,
                ]);
            } elseif ($user->hasRole(Role::PARENT) && ! empty($validated['child_nis'])) {
                Student::where('nis', $validated['child_nis'])
                    ->where(function ($q) use ($user) {
                        $q->whereNull('parent_id')->orWhere('parent_id', $user->id);
                    })
                    ->update(['parent_id' => $user->id]);
            }
        });

        $user->refresh()->load(['role', 'student.schoolClass', 'teacher', 'children.schoolClass', 'children.user']);

        return response()->json([
            'message' => 'Profil berhasil diperbarui.',
            'user' => $this->formatUser($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Berhasil keluar.']);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'exists:users,email'],
        ]);

        $token = strtoupper(Str::random(6));
        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $validated['email']],
            ['token' => Hash::make($token), 'created_at' => now()]
        );

        try {
            Mail::raw(
                "Kode reset password Sistem Absensi SMK Tunas Bangsa Anda adalah: {$token}",
                function ($message) use ($validated) {
                    $message->to($validated['email'])
                        ->subject('Kode Reset Password — SMK Tunas Bangsa');
                }
            );
        } catch (\Throwable $e) {
            // Keep working when local SMTP is not configured
        }

        $response = [
            'message' => 'Kode reset password telah dibuat. Masukkan kode tersebut untuk membuat password baru.',
        ];
        if (app()->environment('local', 'testing')) {
            $response['dev_reset_token'] = $token;
        }

        return response()->json($response);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'exists:users,email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ]);

        $record = DB::table('password_reset_tokens')->where('email', $validated['email'])->first();
        if (! $record || ! Hash::check(strtoupper(trim($validated['token'])), $record->token)) {
            return response()->json(['message' => 'Kode reset password tidak valid atau sudah kedaluwarsa.'], 422);
        }

        User::where('email', $validated['email'])->update([
            'password' => Hash::make($validated['password']),
        ]);
        DB::table('password_reset_tokens')->where('email', $validated['email'])->delete();

        return response()->json(['message' => 'Password berhasil direset. Silakan login kembali.']);
    }

    private function formatUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'username' => $user->username,
            'phone' => $user->phone,
            'role' => $user->role?->name,
            'role_display' => $user->role?->display_name,
            'student' => $user->student ? [
                'id' => $user->student->id,
                'nis' => $user->student->nis,
                'nisn' => $user->student->nisn,
                'class_id' => $user->student->class_id,
                'class_name' => $user->student->schoolClass?->name,
                'gender' => $user->student->gender,
                'device_bound' => (bool) $user->student->device_id,
            ] : null,
            'teacher' => $user->teacher ? [
                'id' => $user->teacher->id,
                'nip' => $user->teacher->nip,
                'subject_specialty' => $user->teacher->subject_specialty,
            ] : null,
            'children' => $user->relationLoaded('children')
                ? $user->children->map(fn ($c) => [
                    'id' => $c->id,
                    'nis' => $c->nis,
                    'name' => $c->user?->name,
                    'class_name' => $c->schoolClass?->name,
                ])->values()->all()
                : [],
        ];
    }
}
