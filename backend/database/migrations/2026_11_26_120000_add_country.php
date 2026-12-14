<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Ventas México y Colombia: cada usuario, cliente, lote y tarjeta es de un país. Máster ve todo.
return new class extends Migration
{
    public function up(): void
    {
        foreach (['users', 'accounts', 'lots', 'cards'] as $table) {
            Schema::table($table, fn (Blueprint $t) => $t->string('country', 2)->default('MX')->index());
        }
    }

    public function down(): void
    {
        foreach (['users', 'accounts', 'lots', 'cards'] as $table) {
            Schema::table($table, fn (Blueprint $t) => $t->dropColumn('country'));
        }
    }
};
