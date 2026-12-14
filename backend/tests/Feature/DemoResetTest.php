<?php

namespace Tests\Feature;

use App\Models\Page;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** demo:reset con un archivo SQLite de verdad (como en el servidor): arma la base aparte y la cambia de un jalón. */
class DemoResetTest extends TestCase
{
    private string $db;

    protected function setUp(): void
    {
        parent::setUp();
        $this->db = sys_get_temp_dir().'/clip-demo-'.uniqid().'.sqlite';
        touch($this->db);
        DB::purge('sqlite');
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => $this->db, 'clipcard.demo.enabled' => true]);
        Storage::fake(config('filesystems.default'));
    }

    protected function tearDown(): void
    {
        DB::purge('sqlite');
        @unlink($this->db);
        @unlink($this->db.'.next');
        parent::tearDown();
    }

    public function test_reiniciar_deja_los_datos_de_ejemplo_y_borra_lo_de_los_visitantes(): void
    {
        $this->artisan('demo:reset')->assertExitCode(0);
        $this->assertTrue(Page::where('name', 'Café Aurora')->exists());

        Page::where('name', 'Café Aurora')->update(['name' => 'Cambiado por un visitante']);
        Storage::disk(config('filesystems.default'))->put('uploads/visitante.jpg', 'x');
        $this->artisan('demo:reset')->assertExitCode(0);

        DB::purge('sqlite');
        $this->assertTrue(Page::where('name', 'Café Aurora')->exists());
        $this->assertFalse(Page::where('name', 'Cambiado por un visitante')->exists());
        $this->assertFalse(Storage::disk(config('filesystems.default'))->exists('uploads/visitante.jpg'));
        $this->assertFileDoesNotExist($this->db.'.next');
    }
}
