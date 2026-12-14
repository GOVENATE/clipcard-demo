<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Ruleta de premios (Plan Máster): el negocio define premios, probabilidad y cada cuánto se puede girar.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pages', fn (Blueprint $t) => $t->json('roulette')->nullable());
        Schema::create('roulette_spins', function (Blueprint $t) {
            $t->id();
            $t->foreignId('page_id')->constrained()->cascadeOnDelete();
            $t->string('device', 64)->index();
            $t->string('prize', 80)->nullable(); // null = "sigue intentando"
            $t->string('code', 12)->nullable()->unique();
            $t->timestamp('redeemed_at')->nullable();
            $t->timestamps();
            $t->index(['page_id', 'device', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('roulette_spins');
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn('roulette'));
    }
};
