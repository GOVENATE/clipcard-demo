<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Placa WiFi ligada a la tarjeta de un negocio.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', fn (Blueprint $t) => $t->string('linked_card_id')->nullable()->index());
    }

    public function down(): void
    {
        Schema::table('cards', fn (Blueprint $t) => $t->dropColumn('linked_card_id'));
    }
};
