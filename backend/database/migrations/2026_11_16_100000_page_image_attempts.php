<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Portada y logo automáticos: de dónde salió cada uno, cuántas veces se ha intentado y por qué falló la última vez.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pages', function (Blueprint $t) {
            $t->string('google_cover_source', 20)->nullable();
            $t->string('google_logo_source', 20)->nullable();
            $t->unsignedTinyInteger('images_attempts')->default(0);
            $t->string('images_error', 160)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn(['google_cover_source', 'google_logo_source', 'images_attempts', 'images_error']));
    }
};
