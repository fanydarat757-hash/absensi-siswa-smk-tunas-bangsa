<?php

use Illuminate\Support\Facades\Route;

Route::get('/{any?}', function () {
    $spa = public_path('index.html');
    if (file_exists($spa)) {
        return response()->file($spa, ['Content-Type' => 'text/html; charset=UTF-8']);
    }

    return view('welcome');
})->where('any', '^(?!api|up).*$');
