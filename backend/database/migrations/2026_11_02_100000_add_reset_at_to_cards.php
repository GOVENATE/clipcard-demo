<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Fecha del último borrado: el nuevo dueño de una tarjeta devuelta solo ve escaneos posteriores.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', fn (Blueprint $t) => $t->timestamp('reset_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('cards', fn (Blueprint $t) => $t->dropColumn('reset_at'));
    }
};
