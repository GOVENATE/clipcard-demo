<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Planes nuevos: Básico → Máster; Intermedio, Premium y Business → Plus. Las tarjetas dejan de tener destino fijo WiFi.
// Mes gratis: trial_used_at marca que la cuenta ya usó su primer mes sin costo.
return new class extends Migration
{
    private const UP = ['Básico' => 'Máster', 'Intermedio' => 'Plus', 'Premium' => 'Plus', 'Business' => 'Plus'];

    public function up(): void
    {
        Schema::table('accounts', fn (Blueprint $t) => $t->timestamp('trial_used_at')->nullable());
        foreach (['accounts', 'subscriptions', 'cards', 'sales', 'orders'] as $table) {
            if (! Schema::hasColumn($table, 'plan')) continue;
            foreach (self::UP as $old => $new) DB::table($table)->where('plan', $old)->update(['plan' => $new]);
        }
        DB::table('cards')->where('locked_destination', 'WiFi')->update(['locked_destination' => null]);
        foreach (['accounts', 'subscriptions', 'orders'] as $table) {
            if (Schema::hasColumn($table, 'plan')) Schema::table($table, fn (Blueprint $t) => $t->string('plan')->default('Máster')->change());
        }
    }

    // Vuelta atrás aproximada: Plus regresa a Intermedio (no se puede saber cuáles eran Premium).
    public function down(): void
    {
        foreach (['accounts', 'subscriptions', 'cards', 'sales', 'orders'] as $table) {
            if (! Schema::hasColumn($table, 'plan')) continue;
            DB::table($table)->where('plan', 'Máster')->update(['plan' => 'Básico']);
            DB::table($table)->where('plan', 'Plus')->update(['plan' => 'Intermedio']);
        }
        foreach (['accounts', 'subscriptions', 'orders'] as $table) {
            if (Schema::hasColumn($table, 'plan')) Schema::table($table, fn (Blueprint $t) => $t->string('plan')->default('Básico')->change());
        }
        Schema::table('accounts', fn (Blueprint $t) => $t->dropColumn('trial_used_at'));
    }
};
