<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// El negocio pide eliminar su cuenta desde Ajustes: queda la solicitud para que el admin la atienda.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('accounts', fn (Blueprint $t) => $t->timestamp('deletion_requested_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('accounts', fn (Blueprint $t) => $t->dropColumn('deletion_requested_at'));
    }
};
