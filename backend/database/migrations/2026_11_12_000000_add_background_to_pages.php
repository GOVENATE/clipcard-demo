<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Diseños del mini sitio: el tema guarda el diseño elegido ("sunset", "c:#ff0066"…) y la foto de fondo propia.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pages', function (Blueprint $t) {
            $t->string('theme', 20)->default('light')->change();
            $t->string('background_url', 2000)->nullable()->after('photo_url');
        });
    }

    public function down(): void
    {
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn('background_url'));
    }
};
