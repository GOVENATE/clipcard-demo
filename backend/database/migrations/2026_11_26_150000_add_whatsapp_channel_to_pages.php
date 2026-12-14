<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Canal de WhatsApp del negocio (recompensas): enlace, invitar después de la ruleta y el texto de invitación.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pages', fn (Blueprint $t) => $t->json('whatsapp_channel')->nullable());
    }

    public function down(): void
    {
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn('whatsapp_channel'));
    }
};
