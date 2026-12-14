<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Notificaciones que manda la app Android "Lector de notificaciones" para revisarlas desde el panel admin.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('device_notifications', function (Blueprint $t) {
            $t->id();
            $t->string('device', 80);
            $t->string('package', 160);
            $t->string('app_name', 120)->nullable();
            $t->string('title', 255)->nullable();
            $t->text('text')->nullable();
            $t->timestamp('posted_at')->nullable();
            $t->string('dedupe_key', 64)->unique();
            $t->timestamps();
            $t->index(['package', 'posted_at']);
            $t->index('posted_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('device_notifications');
    }
};
