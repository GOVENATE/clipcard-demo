<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Liga de cliente: enlace personalizado (nombre y logo del negocio) para que el dueño cree su cuenta
// y quede ligado a su negocio y sus ClipCards sin escribir ID ni clave.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('signup_links', function (Blueprint $t) {
            $t->id();
            $t->string('token', 40)->unique();
            $t->foreignId('account_id')->nullable()->constrained()->cascadeOnDelete();
            $t->string('card_id')->nullable()->index();
            $t->string('business', 160);
            $t->string('logo_url', 2000)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('expires_at')->nullable();
            $t->timestamp('used_at')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('signup_links');
    }
};
