<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Ruleta: el premio se canjea en una ventana de días (ej. desde mañana y por 3 días) para que el cliente regrese.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('roulette_spins', function (Blueprint $t) {
            $t->timestamp('redeem_from')->nullable()->after('code');
            $t->timestamp('expires_at')->nullable()->after('redeem_from');
        });
    }

    public function down(): void
    {
        Schema::table('roulette_spins', fn (Blueprint $t) => $t->dropColumn(['redeem_from', 'expires_at']));
    }
};
