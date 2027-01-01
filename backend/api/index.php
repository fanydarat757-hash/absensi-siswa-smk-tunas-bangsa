<?php

if (getenv('VERCEL')) {
    // Prevent Symfony/Laravel from stripping '/api' when SCRIPT_NAME is '/api/index.php'
    $_SERVER['SCRIPT_NAME'] = '/index.php';
    $_SERVER['PHP_SELF'] = '/index.php';

    $tmpStorage = '/tmp/storage';
    foreach ([
        $tmpStorage,
        $tmpStorage . '/app/private/selfies',
        $tmpStorage . '/app/private/leaves',
        $tmpStorage . '/framework/cache/data',
        $tmpStorage . '/framework/sessions',
        $tmpStorage . '/framework/views',
        $tmpStorage . '/logs',
    ] as $dir) {
        if (! is_dir($dir)) {
            @mkdir($dir, 0777, true);
        }
    }

    foreach ([
        'APP_STORAGE' => $tmpStorage,
        'VIEW_COMPILED_PATH' => $tmpStorage . '/framework/views',
        'APP_SERVICES_CACHE' => $tmpStorage . '/services.php',
        'APP_PACKAGES_CACHE' => $tmpStorage . '/packages.php',
        'APP_CONFIG_CACHE' => $tmpStorage . '/config.php',
        'APP_ROUTES_CACHE' => $tmpStorage . '/routes.php',
    ] as $k => $v) {
        putenv("{$k}={$v}");
        $_ENV[$k] = $v;
        $_SERVER[$k] = $v;
    }

    $externalUrl = getenv('POSTGRES_URL') ?: (getenv('DATABASE_URL') ?: getenv('DB_URL'));
    if ($externalUrl) {
        putenv('DB_CONNECTION=pgsql');
        putenv("DB_URL={$externalUrl}");
        $_ENV['DB_CONNECTION'] = 'pgsql';
        $_ENV['DB_URL'] = $externalUrl;
    } elseif (! getenv('DB_HOST')) {
        $sqlitePath = '/tmp/database.sqlite';
        $seedPath = __DIR__ . '/../database/vercel_seed.sqlite';
        if (! file_exists($sqlitePath) || filesize($sqlitePath) === 0) {
            if (file_exists($seedPath)) {
                @copy($seedPath, $sqlitePath);
            } else {
                @touch($sqlitePath);
            }
        }
        putenv('DB_CONNECTION=sqlite');
        putenv("DB_DATABASE={$sqlitePath}");
        $_ENV['DB_CONNECTION'] = 'sqlite';
        $_ENV['DB_DATABASE'] = $sqlitePath;
    }
}

require __DIR__ . '/../vendor/autoload.php';

$app = require_once __DIR__ . '/../bootstrap/app.php';

if (getenv('VERCEL')) {
    $app->useStoragePath('/tmp/storage');
}

$app->handleRequest(Illuminate\Http\Request::capture());
