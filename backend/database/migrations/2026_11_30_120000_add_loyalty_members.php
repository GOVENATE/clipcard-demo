<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Miembros del programa de lealtad: nombre y token de su tarjeta digital.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('loyalty_stamps', function (Blueprint $t) {
            $t->string('name', 60)->nullable();
            $t->string('token', 16)->nullable()->unique();
            $t->timestamp('joined_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('loyalty_stamps', function (Blueprint $t) {
            $t->dropUnique(['token']);
            $t->dropColumn(['name', 'token', 'joined_at']);
        });
    }
};
