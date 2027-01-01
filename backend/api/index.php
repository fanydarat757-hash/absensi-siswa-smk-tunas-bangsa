<?php

if (getenv('VERCEL')) {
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

    $externalUrl = getenv('POSTGRES_URL') ?: (getenv('DATABASE_URL') ?: getenv('DB_URL'));
    if ($externalUrl) {
        putenv("DB_CONNECTION=pgsql");
        putenv("DB_URL={$externalUrl}");
        $_ENV['DB_CONNECTION'] = 'pgsql';
        $_ENV['DB_URL'] = $externalUrl;
    } elseif (! getenv('DB_HOST')) {
        $sqlitePath = '/tmp/database.sqlite';
        if (! file_exists($sqlitePath)) {
            touch($sqlitePath);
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

    if (getenv('DB_CONNECTION') === 'sqlite') {
        try {
            $pdo = new PDO('sqlite:/tmp/database.sqlite');
            $res = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='users'");
            if (! $res || ! $res->fetch()) {
                $kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
                $kernel->call('migrate', ['--force' => true]);
                $kernel->call('db:seed', ['--force' => true]);
            }
        } catch (Throwable $e) {
            // Let Laravel handle if migration fails
        }
    }
}

$app->handleRequest(Illuminate\Http\Request::capture());
