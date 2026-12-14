<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Categoría del negocio de la tarjeta (restaurante, cafetería, tienda…), elegida al asignarla.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', fn (Blueprint $t) => $t->string('category', 60)->nullable()->after('business'));
    }

    public function down(): void
    {
        Schema::table('cards', fn (Blueprint $t) => $t->dropColumn('category'));
    }
};
