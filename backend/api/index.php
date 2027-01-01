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
        $_SERVER['DB_CONNECTION'] = 'pgsql';
        $_SERVER['DB_URL'] = $externalUrl;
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

if (getenv('VERCEL') && getenv('DB_CONNECTION') === 'pgsql' && getenv('DB_URL')) {
    try {
        $parts = parse_url(getenv('DB_URL'));
        $host = $parts['host'] ?? '';
        $port = $parts['port'] ?? 5432;
        $dbname = ltrim($parts['path'] ?? '/postgres', '/');
        $user = isset($parts['user']) ? urldecode($parts['user']) : '';
        $pass = isset($parts['pass']) ? urldecode($parts['pass']) : '';
        $dsn = "pgsql:host={$host};port={$port};dbname={$dbname};sslmode=require";
        $pdo = new PDO($dsn, $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $exists = $pdo->query("SELECT to_regclass('public.users')")->fetchColumn();
        if (! $exists) {
            $consoleApp = require __DIR__ . '/../bootstrap/app.php';
            $consoleApp->useStoragePath('/tmp/storage');
            $kernel = $consoleApp->make(Illuminate\Contracts\Console\Kernel::class);
            $kernel->call('migrate', ['--force' => true]);
            $kernel->call('db:seed', ['--force' => true]);
            unset($consoleApp, $kernel);
        }
    } catch (Throwable $e) {
        error_log('VERCEL_PGSQL_INIT_ERR: ' . $e->getMessage());
    }
}

$app = require __DIR__ . '/../bootstrap/app.php';

if (getenv('VERCEL')) {
    $app->useStoragePath('/tmp/storage');
}

$app->handleRequest(Illuminate\Http\Request::capture());
