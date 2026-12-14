<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Mini página del negocio (lo que ve quien toca o escanea la tarjeta) y las opiniones de la encuesta.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pages', function (Blueprint $t) {
            $t->id();
            $t->foreignId('account_id')->nullable()->constrained('accounts')->nullOnDelete();
            $t->string('name');
            $t->string('category', 60)->nullable();
            $t->string('place_id', 300)->nullable();
            $t->text('google_review_url')->nullable();
            $t->json('sections')->nullable(); // {reviews, links, wifi}
            $t->json('links')->nullable();    // {instagram, facebook, tiktok, whatsapp, website}
            $t->json('wifi')->nullable();     // {ssid, password, security}
            $t->timestamps();
        });

        Schema::table('cards', fn (Blueprint $t) => $t->foreignId('page_id')->nullable()->after('category')->constrained('pages')->nullOnDelete());

        Schema::create('feedback', function (Blueprint $t) {
            $t->id();
            $t->foreignId('page_id')->constrained('pages')->cascadeOnDelete();
            $t->string('card_id')->nullable();
            $t->unsignedTinyInteger('rating');
            $t->text('comment')->nullable();
            $t->string('contact', 160)->nullable();
            $t->boolean('to_google')->default(false);
            $t->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('feedback');
        Schema::table('cards', function (Blueprint $t) { $t->dropConstrainedForeignId('page_id'); });
        Schema::dropIfExists('pages');
    }
};
