<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Portada y logo que ClipCard encuentra solo (foto principal de Google Maps y logo del sitio web o de Maps).
// Son el respaldo: si el negocio sube los suyos (cover_url / photo_url), esos tienen prioridad.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pages', function (Blueprint $t) {
            $t->string('google_cover_url', 2000)->nullable()->after('cover_url');
            $t->string('google_logo_url', 2000)->nullable()->after('google_cover_url');
            $t->timestamp('images_checked_at')->nullable()->after('google_logo_url');
        });
    }

    public function down(): void
    {
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn(['google_cover_url', 'google_logo_url', 'images_checked_at']));
    }
};
