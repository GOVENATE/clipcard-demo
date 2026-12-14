<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Embudo de anuncios (TikTok / Facebook): el negocio ve su MiniWeb de prueba y deja sus datos.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('demo_pages', function (Blueprint $t) {
            $t->id();
            $t->string('token', 40)->unique();
            $t->string('place_id', 300)->nullable()->index();
            // Datos del negocio en el formato del editor (Page::rules), para convertirlo en página real.
            $t->json('data');
            $t->string('source', 40)->nullable();
            $t->json('utm')->nullable();
            $t->string('ip_hash', 64)->nullable();
            $t->unsignedInteger('views')->default(0);
            $t->timestamp('expires_at')->index();
            $t->timestamps();
        });

        Schema::table('shop_leads', function (Blueprint $t) {
            $t->string('email')->nullable()->change();
            $t->string('name', 120)->nullable()->after('id');
            $t->string('phone', 30)->nullable()->after('email');
            $t->string('business', 160)->nullable()->after('phone');
            $t->string('interest', 30)->nullable()->after('source');
            $t->string('status', 20)->default('nuevo')->after('interest');
            $t->text('notes')->nullable()->after('status');
            $t->foreignId('demo_page_id')->nullable()->after('notes')->constrained('demo_pages')->nullOnDelete();
            $t->foreignId('account_id')->nullable()->after('demo_page_id')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('shop_leads', function (Blueprint $t) {
            $t->dropConstrainedForeignId('account_id');
            $t->dropConstrainedForeignId('demo_page_id');
            $t->dropColumn(['name', 'phone', 'business', 'interest', 'status', 'notes']);
        });
        Schema::dropIfExists('demo_pages');
    }
};
