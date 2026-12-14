<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Menú digital, promociones y programa de lealtad (sellos) de la mini página.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pages', function (Blueprint $t) {
            $t->json('menu')->nullable();
            $t->json('promos')->nullable();
            $t->json('loyalty')->nullable();
        });
        Schema::create('loyalty_stamps', function (Blueprint $t) {
            $t->id();
            $t->foreignId('page_id')->constrained()->cascadeOnDelete();
            $t->string('phone', 20);
            $t->unsignedInteger('stamps')->default(0);
            $t->unsignedInteger('rewards')->default(0);
            $t->timestamp('last_stamp_at')->nullable();
            $t->timestamps();
            $t->unique(['page_id', 'phone']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loyalty_stamps');
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn(['menu', 'promos', 'loyalty']));
    }
};
