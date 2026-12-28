<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SchoolSetting extends Model
{
    protected $fillable = [
        'school_name',
        'school_address',
        'latitude',
        'longitude',
        'radius_meters',
        'max_gps_accuracy_meters',
        'check_in_time',
        'check_out_time',
        'late_tolerance_minutes',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'radius_meters' => 'integer',
            'max_gps_accuracy_meters' => 'float',
            'late_tolerance_minutes' => 'integer',
        ];
    }

    public static function current(): self
    {
        return self::firstOrCreate([], [
            'school_name' => 'SMK Tunas Bangsa',
            'school_address' => 'W6GQ+C93, Bumirahayu, Kec. Bumi Ratu Nuban, Kabupaten Lampung Tengah, Lampung 34172',
            'latitude' => -5.07399620,
            'longitude' => 105.23842610,
            'radius_meters' => 25,
            'max_gps_accuracy_meters' => 50,
            'check_in_time' => '07:00:00',
            'check_out_time' => '15:00:00',
            'late_tolerance_minutes' => 15,
        ]);
    }
}
