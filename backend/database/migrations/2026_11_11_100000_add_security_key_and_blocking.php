<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Clave de seguridad para cambiar a dónde lleva una tarjeta ya activa (la gestiona el admin).
        Schema::table('accounts', function (Blueprint $t) {
            $t->string('security_key_hash')->nullable();
            $t->unsignedTinyInteger('security_key_attempts')->default(0);
            $t->timestamp('security_key_locked_until')->nullable();
        });
        // Bloqueo desde el admin: la tarjeta o la página dejan de mostrarse.
        Schema::table('cards', fn (Blueprint $t) => $t->string('blocked_reason', 300)->nullable());
        Schema::table('pages', function (Blueprint $t) {
            $t->timestamp('blocked_at')->nullable();
            $t->string('blocked_reason', 300)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('accounts', fn (Blueprint $t) => $t->dropColumn(['security_key_hash', 'security_key_attempts', 'security_key_locked_until']));
        Schema::table('cards', fn (Blueprint $t) => $t->dropColumn('blocked_reason'));
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn(['blocked_at', 'blocked_reason']));
    }
};
