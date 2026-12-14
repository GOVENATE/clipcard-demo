<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Lo que compró el cliente: plan de la tarjeta y, en Básico, el destino fijo (por ejemplo Google Reviews).
// Vacío = tarjeta sin configurar de antemano (flujo libre).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', function (Blueprint $t) {
            $t->string('plan', 20)->nullable();
            $t->string('locked_destination', 40)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('cards', fn (Blueprint $t) => $t->dropColumn(['plan', 'locked_destination']));
    }
};
