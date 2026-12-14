<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Desde cuándo la cuenta usa el servicio (su primera tarjeta vinculada). Sin tarjeta bancaria registrada en Stripe,
// el servicio se pausa a los 30 días. Las cuentas que ya existían quedan en null: no se pausan.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('accounts', fn (Blueprint $t) => $t->timestamp('service_started_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('accounts', fn (Blueprint $t) => $t->dropColumn('service_started_at'));
    }
};
