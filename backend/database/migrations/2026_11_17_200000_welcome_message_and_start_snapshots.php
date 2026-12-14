<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Mensaje que ve el cliente después de calificar ("Gracias por visitarnos", editable por página)
// y la "foto de arranque" de cada cuenta: sus estadísticas el día en que se vinculó su primera tarjeta,
// para que los reportes por correo comparen contra cómo empezó.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pages', fn (Blueprint $t) => $t->string('welcome_message', 160)->nullable());
        Schema::create('account_snapshots', function (Blueprint $t) {
            $t->id();
            $t->foreignId('account_id')->unique()->constrained()->cascadeOnDelete();
            $t->timestamp('taken_at');
            $t->json('stats');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('account_snapshots');
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn('welcome_message'));
    }
};
