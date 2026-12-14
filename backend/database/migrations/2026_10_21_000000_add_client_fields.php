<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Activación por el cliente: negocio de Google elegido, fecha de activación y solicitud del plan Business.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', function (Blueprint $t) {
            $t->string('place_id')->nullable();
            $t->timestamp('activated_at')->nullable();
        });
        Schema::table('accounts', function (Blueprint $t) {
            $t->timestamp('business_requested_at')->nullable();
        });
        DB::table('accounts')->where('plan', '!=', 'Business')->update(['plan' => 'Básico']);
    }

    public function down(): void
    {
        Schema::table('cards', fn (Blueprint $t) => $t->dropColumn(['place_id', 'activated_at']));
        Schema::table('accounts', fn (Blueprint $t) => $t->dropColumn('business_requested_at'));
    }
};
