<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Bloqueo por intentos fallidos y datos de cada sesión abierta (dispositivo e IP).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->unsignedTinyInteger('failed_logins')->default(0);
            $t->timestamp('locked_until')->nullable();
        });
        Schema::table('personal_access_tokens', function (Blueprint $t) {
            $t->string('ip', 45)->nullable();
            $t->string('user_agent', 255)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('personal_access_tokens', fn (Blueprint $t) => $t->dropColumn(['ip', 'user_agent']));
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['failed_logins', 'locked_until']));
    }
};
