<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Copias de una tarjeta antes de borrarla (para restaurarla) y fechas para saber si el chip quedó desactualizado.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('card_snapshots', function (Blueprint $t) {
            $t->id();
            $t->string('card_id', 20)->index();
            $t->json('data');
            $t->string('reason', 40);
            $t->foreignId('user_id')->nullable();
            $t->timestamp('restored_at')->nullable();
            $t->timestamps();
        });
        Schema::table('cards', function (Blueprint $t) {
            $t->timestamp('chip_written_at')->nullable();
            $t->timestamp('content_changed_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('card_snapshots');
        Schema::table('cards', fn (Blueprint $t) => $t->dropColumn(['chip_written_at', 'content_changed_at']));
    }
};
