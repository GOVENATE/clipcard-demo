<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Portada de la mini web (foto ancha arriba, aparte del tema) y registro de cada clic dentro de ella
// (redes, promociones, WiFi, menú, reseñas…) para que el negocio y el admin vean qué usan sus clientes.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pages', fn (Blueprint $t) => $t->string('cover_url', 2000)->nullable()->after('photo_url'));
        Schema::create('page_clicks', function (Blueprint $t) {
            $t->id();
            $t->foreignId('page_id')->constrained('pages')->cascadeOnDelete();
            $t->string('card_id', 20)->nullable();
            $t->string('target', 40);
            $t->timestamp('created_at')->useCurrent();
            $t->index(['page_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('page_clicks');
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn('cover_url'));
    }
};
