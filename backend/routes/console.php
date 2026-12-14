<?php

use App\Support\Demo;
use App\Support\Files;
use Database\Seeders\DemoSeeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

// php artisan demo:reset
// Borra todo y vuelve a cargar los datos de la demo.
Artisan::command('demo:reset', function () {
    if (! Demo::enabled()) {
        $this->error('Solo funciona con DEMO_MODE=true.');

        return 1;
    }

    // Borro lo que subieron los visitantes. El seeder vuelve a poner las fotos de la demo.
    $disk = Files::disk();
    foreach ($disk->files('uploads') as $file) {
        $disk->delete($file);
    }

    $connection = config('database.default');
    $database = config("database.connections.$connection.database");
    $driver = config("database.connections.$connection.driver");

    // Si no es SQLite en archivo, simplemente borro y vuelvo a crear todo.
    if ($driver !== 'sqlite' || $database === ':memory:') {
        $this->call('migrate:fresh', ['--force' => true, '--seed' => true, '--seeder' => DemoSeeder::class]);

        return 0;
    }

    // Con SQLite armo la base nueva en otro archivo y al final la cambio por la actual.
    // Así la demo no se queda vacía mientras se reinicia.
    $newFile = $database.'.next';
    @unlink($newFile);
    touch($newFile);

    DB::purge($connection);
    config(["database.connections.$connection.database" => $newFile]);

    try {
        $this->call('migrate', ['--force' => true]);
        $this->call('db:seed', ['--class' => DemoSeeder::class, '--force' => true]);
    } finally {
        // Pase lo que pase, regreso la conexión al archivo original.
        DB::purge($connection);
        config(["database.connections.$connection.database" => $database]);
    }

    rename($newFile, $database);
    $this->info('Demo reiniciada: '.now()->format('H:i'));

    return 0;
})->purpose('Reinicia los datos de la demo pública');

// Con la demo prendida, se reinicia sola cada X minutos.
if (Demo::enabled()) {
    Schedule::command('demo:reset')
        ->cron('*/'.Demo::minutes().' * * * *')
        ->withoutOverlapping();
}
