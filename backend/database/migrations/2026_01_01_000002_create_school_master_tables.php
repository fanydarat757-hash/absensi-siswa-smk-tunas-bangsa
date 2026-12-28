<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('academic_years', function (Blueprint $table) {
            $table->id();
            $table->string('name', 32); // e.g. 2026/2027
            $table->enum('semester', ['ganjil', 'genap'])->default('ganjil');
            $table->date('start_date');
            $table->date('end_date');
            $table->boolean('is_active')->default(false);
            $table->timestamps();
        });

        Schema::create('teachers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('nip', 32)->nullable()->unique();
            $table->string('phone', 25)->nullable();
            $table->string('subject_specialty', 100)->nullable();
            $table->timestamps();
        });

        Schema::create('classes', function (Blueprint $table) {
            $table->id();
            $table->string('name', 50); // e.g. XI RPL 1
            $table->enum('grade_level', ['X', 'XI', 'XII']);
            $table->string('major', 50); // e.g. RPL, TKJ, MM
            $table->foreignId('academic_year_id')->constrained('academic_years')->cascadeOnDelete();
            $table->foreignId('homeroom_teacher_id')->nullable()->constrained('teachers')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('students', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('nis', 32)->unique();
            $table->string('nisn', 32)->nullable()->unique();
            $table->foreignId('class_id')->constrained('classes')->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('gender', ['L', 'P'])->default('L');
            $table->string('phone', 25)->nullable();
            $table->string('device_id', 100)->nullable()->index();
            $table->timestamp('device_bound_at')->nullable();
            $table->timestamps();
        });

        Schema::create('holidays', function (Blueprint $table) {
            $table->id();
            $table->date('date')->unique();
            $table->string('name', 120);
            $table->text('description')->nullable();
            $table->timestamps();
        });

        Schema::create('school_settings', function (Blueprint $table) {
            $table->id();
            $table->string('school_name', 150)->default('SMK Tunas Bangsa');
            $table->string('school_address', 255)->nullable();
            $table->decimal('latitude', 10, 8)->default(-5.07399620);
            $table->decimal('longitude', 11, 8)->default(105.23842610);
            $table->integer('radius_meters')->default(25);
            $table->float('max_gps_accuracy_meters')->default(50);
            $table->time('check_in_time')->default('07:00:00');
            $table->time('check_out_time')->default('15:00:00');
            $table->integer('late_tolerance_minutes')->default(15);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('school_settings');
        Schema::dropIfExists('holidays');
        Schema::dropIfExists('students');
        Schema::dropIfExists('classes');
        Schema::dropIfExists('teachers');
        Schema::dropIfExists('academic_years');
    }
};
