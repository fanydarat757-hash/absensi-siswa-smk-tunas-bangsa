<?php

use App\Http\Controllers\Api\AdminPortalController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ParentPortalController;
use App\Http\Controllers\Api\PrivateFileController;
use App\Http\Controllers\Api\StudentPortalController;
use App\Http\Controllers\Api\TeacherPortalController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Route;

// Production Cron Endpoint (for Vercel Cron / external scheduler)
Route::get('/cron/run', function (Request $request) {
    $secret = env('CRON_SECRET', 'smktb-cron-secret');
    $provided = $request->bearerToken() ?: $request->query('secret');
    if (! hash_equals((string) $secret, (string) $provided)) {
        return response()->json(['message' => 'Unauthorized cron secret.'], 401);
    }

    Artisan::call('attendance:auto-alpha');
    $alphaOut = trim(Artisan::output());
    Artisan::call('attendance:cleanup-selfies');
    $cleanupOut = trim(Artisan::output());

    return response()->json([
        'status' => 'ok',
        'auto_alpha' => $alphaOut,
        'cleanup_selfies' => $cleanupOut,
    ]);
});

// Public reference for student registration
Route::get('/public/classes', [AuthController::class, 'publicClasses']);

// Separated Role-Based Login & Registration Endpoints (Rate Limited)
Route::prefix('auth')->middleware('throttle:login')->group(function () {
    Route::post('/student/login', [AuthController::class, 'studentLogin']);
    Route::post('/student/register', [AuthController::class, 'studentRegister']);
    Route::post('/teacher/login', [AuthController::class, 'teacherLogin']);
    Route::post('/teacher/register', [AuthController::class, 'teacherRegister']);
    Route::post('/admin/login', [AuthController::class, 'adminLogin']);
    Route::post('/admin/register', [AuthController::class, 'adminRegister']);
    Route::post('/parent/login', [AuthController::class, 'parentLogin']);
    Route::post('/parent/register', [AuthController::class, 'parentRegister']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::put('/auth/profile', [AuthController::class, 'updateProfile']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    // Protected Private Files (Selfies only for Admin & Teacher)
    Route::get('/files/selfie/{attendanceId}/{type?}', [PrivateFileController::class, 'selfie'])
        ->middleware('role:admin,teacher');
    Route::get('/files/leave/{leaveId}', [PrivateFileController::class, 'leaveAttachment'])
        ->middleware('role:admin,teacher,student');

    // 1. Portal Siswa
    Route::prefix('student')->middleware('role:student')->group(function () {
        Route::get('/dashboard', [StudentPortalController::class, 'dashboard']);
        Route::post('/check-in', [StudentPortalController::class, 'checkIn'])->middleware('throttle:attendance-action');
        Route::post('/check-out', [StudentPortalController::class, 'checkOut'])->middleware('throttle:attendance-action');
        Route::get('/history', [StudentPortalController::class, 'history']);
        Route::get('/leaves', [StudentPortalController::class, 'leaves']);
        Route::post('/leaves', [StudentPortalController::class, 'submitLeave']);
    });

    // 2. Portal Guru / Wali Kelas (No teacher attendance; strictly managing student attendance)
    Route::prefix('teacher')->middleware('role:teacher')->group(function () {
        Route::get('/dashboard', [TeacherPortalController::class, 'dashboard']);
        Route::get('/classes/{classId}/students', [TeacherPortalController::class, 'classStudents']);
        Route::post('/classes/{classId}/mark-all-present', [TeacherPortalController::class, 'markAllPresent']);
        Route::post('/attendances/manual', [TeacherPortalController::class, 'manualAttendance']);
        Route::get('/leaves', [TeacherPortalController::class, 'leaves']);
        Route::post('/leaves/{leaveId}/review', [TeacherPortalController::class, 'reviewLeave']);
        Route::get('/selfie-audit', [TeacherPortalController::class, 'selfieAudit']);
        Route::get('/recap', [TeacherPortalController::class, 'recap']);
        Route::get('/recap/export', [TeacherPortalController::class, 'exportRecap']);
    });

    // 3. Portal Admin / TU
    Route::prefix('admin')->middleware('role:admin')->group(function () {
        Route::get('/dashboard', [AdminPortalController::class, 'dashboard']);
        Route::get('/anomalies', [AdminPortalController::class, 'anomalies']);

        Route::get('/settings', [AdminPortalController::class, 'getSettings']);
        Route::put('/settings', [AdminPortalController::class, 'updateSettings']);

        Route::get('/academic-years', [AdminPortalController::class, 'academicYearsIndex']);
        Route::post('/academic-years', [AdminPortalController::class, 'academicYearsStore']);
        Route::put('/academic-years/{id}', [AdminPortalController::class, 'academicYearsUpdate']);
        Route::delete('/academic-years/{id}', [AdminPortalController::class, 'academicYearsDestroy']);

        Route::get('/classes', [AdminPortalController::class, 'classesIndex']);
        Route::post('/classes', [AdminPortalController::class, 'classesStore']);
        Route::put('/classes/{id}', [AdminPortalController::class, 'classesUpdate']);
        Route::delete('/classes/{id}', [AdminPortalController::class, 'classesDestroy']);

        Route::get('/teachers', [AdminPortalController::class, 'teachersIndex']);
        Route::post('/teachers', [AdminPortalController::class, 'teachersStore']);
        Route::put('/teachers/{id}', [AdminPortalController::class, 'teachersUpdate']);
        Route::delete('/teachers/{id}', [AdminPortalController::class, 'teachersDestroy']);

        Route::get('/students', [AdminPortalController::class, 'studentsIndex']);
        Route::get('/students/import-template', [AdminPortalController::class, 'downloadStudentImportTemplate']);
        Route::post('/students/import', [AdminPortalController::class, 'importStudents']);
        Route::post('/students', [AdminPortalController::class, 'studentsStore']);
        Route::put('/students/{id}', [AdminPortalController::class, 'studentsUpdate']);
        Route::delete('/students/{id}', [AdminPortalController::class, 'studentsDestroy']);
        Route::post('/students/{id}/reset-device', [AdminPortalController::class, 'resetStudentDevice']);

        Route::get('/parents', [AdminPortalController::class, 'parentsIndex']);
        Route::post('/parents', [AdminPortalController::class, 'parentsStore']);
        Route::put('/parents/{id}', [AdminPortalController::class, 'parentsUpdate']);
        Route::delete('/parents/{id}', [AdminPortalController::class, 'parentsDestroy']);

        Route::get('/schedules', [AdminPortalController::class, 'schedulesIndex']);
        Route::post('/schedules', [AdminPortalController::class, 'schedulesStore']);
        Route::put('/schedules/{id}', [AdminPortalController::class, 'schedulesUpdate']);
        Route::delete('/schedules/{id}', [AdminPortalController::class, 'schedulesDestroy']);

        Route::get('/holidays', [AdminPortalController::class, 'holidaysIndex']);
        Route::post('/holidays', [AdminPortalController::class, 'holidaysStore']);
        Route::put('/holidays/{id}', [AdminPortalController::class, 'holidaysUpdate']);
        Route::delete('/holidays/{id}', [AdminPortalController::class, 'holidaysDestroy']);

        Route::get('/selfie-audit', [AdminPortalController::class, 'selfieAudit']);
        Route::get('/attendance-logs', [AdminPortalController::class, 'attendanceLogs']);
        Route::get('/recap', [AdminPortalController::class, 'recap']);
        Route::get('/recap/export', [AdminPortalController::class, 'exportRecap']);
    });

    // 4. Portal Orang Tua
    Route::prefix('parent')->middleware('role:parent')->group(function () {
        Route::get('/dashboard', [ParentPortalController::class, 'dashboard']);
        Route::get('/children/{studentId}/history', [ParentPortalController::class, 'childHistory']);
        Route::get('/notifications', [ParentPortalController::class, 'notifications']);
        Route::post('/notifications/read-all', [ParentPortalController::class, 'markAllRead']);
    });
});
