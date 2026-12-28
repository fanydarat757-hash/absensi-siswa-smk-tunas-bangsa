<?php

namespace App\Services;

use App\Models\ParentNotification;
use App\Models\Student;

class ParentNotificationService
{
    public static function notify(Student $student, string $title, string $message, string $type = 'info'): void
    {
        if (! $student->parent_id) {
            return;
        }

        ParentNotification::create([
            'parent_user_id' => $student->parent_id,
            'student_id' => $student->id,
            'title' => $title,
            'message' => $message,
            'type' => $type,
            'is_read' => false,
        ]);
    }
}
