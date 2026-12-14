<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Instagram del negocio (API oficial de Meta): la conexión de cada mini web y sus seguidores por día.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('instagram_connections', function (Blueprint $t) {
            $t->id();
            $t->foreignId('page_id')->unique()->constrained()->cascadeOnDelete();
            $t->string('ig_user_id', 64);
            $t->string('username', 120)->nullable();
            $t->text('access_token');
            $t->timestamp('token_expires_at')->nullable();
            $t->timestamp('synced_at')->nullable();
            $t->string('last_error', 255)->nullable();
            $t->timestamps();
        });
        Schema::create('instagram_daily', function (Blueprint $t) {
            $t->id();
            $t->foreignId('page_id')->constrained()->cascadeOnDelete();
            $t->date('date');
            $t->unsignedInteger('followers')->nullable();
            $t->integer('new_followers')->nullable();
            $t->unique(['page_id', 'date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('instagram_daily');
        Schema::dropIfExists('instagram_connections');
    }
};
