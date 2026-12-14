<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Tema de la mini página: claro (crema) u oscuro. Lo elige el negocio.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pages', fn (Blueprint $t) => $t->string('theme', 10)->default('light'));
    }

    public function down(): void
    {
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn('theme'));
    }
};
