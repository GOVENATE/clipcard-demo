<?php

use App\Models\Page;
use Illuminate\Database\Migrations\Migration;

// Las páginas que ya tenían WiFi lo dejan en sus redes guardadas, para que aparezca como sugerencia al escribir.
return new class extends Migration
{
    public function up(): void
    {
        Page::query()->each(fn (Page $p) => $p->rememberWifi());
    }

    public function down(): void {}
};
