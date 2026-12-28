<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('attendance:auto-alpha')->weekdays()->dailyAt('15:30');
Schedule::command('attendance:cleanup-selfies')->dailyAt('02:00');
