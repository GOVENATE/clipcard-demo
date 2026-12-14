<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// "Reiniciar 30 días" (admin): desde cuándo vuelven a contar los 30 días de prueba de una cuenta o de una tarjeta sin cuenta.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('accounts', fn (Blueprint $t) => $t->timestamp('trial_restarted_at')->nullable());
        Schema::table('cards', fn (Blueprint $t) => $t->timestamp('trial_restarted_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('accounts', fn (Blueprint $t) => $t->dropColumn('trial_restarted_at'));
        Schema::table('cards', fn (Blueprint $t) => $t->dropColumn('trial_restarted_at'));
    }
};
