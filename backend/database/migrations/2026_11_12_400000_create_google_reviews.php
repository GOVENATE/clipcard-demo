<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Reseñas de Google de cada mini página, recolectadas por el servicio "reviews" (Docker).
// En la página queda su turno en la ronda: cuándo se revisó, si alguien lo pidió y quién lo está revisando.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('google_reviews', function (Blueprint $t) {
            $t->id();
            $t->foreignId('page_id')->constrained()->cascadeOnDelete();
            $t->string('review_id', 191);
            $t->string('author', 160)->nullable();
            $t->string('author_photo', 500)->nullable();
            $t->string('author_url', 500)->nullable();
            $t->unsignedTinyInteger('rating');
            $t->text('text')->nullable();
            $t->string('when_text', 60)->nullable();
            $t->timestamp('published_at')->nullable();
            $t->json('images')->nullable();
            $t->timestamp('first_seen_at')->nullable();
            $t->timestamps();
            $t->unique(['page_id', 'review_id']);
            $t->index(['page_id', 'published_at']);
        });

        Schema::table('pages', function (Blueprint $t) {
            $t->string('google_address', 300)->nullable();
            $t->string('google_title', 200)->nullable();
            $t->string('google_cid', 40)->nullable();
            $t->decimal('google_rating', 2, 1)->nullable();
            $t->unsignedInteger('google_review_count')->nullable();
            $t->json('google_rating_breakdown')->nullable();
            $t->timestamp('reviews_synced_at')->nullable();
            $t->timestamp('reviews_full_at')->nullable();
            $t->timestamp('reviews_requested_at')->nullable();
            $t->timestamp('reviews_claimed_at')->nullable();
            $t->string('reviews_claimed_by', 80)->nullable();
            $t->unsignedTinyInteger('reviews_fail_count')->default(0);
            $t->string('reviews_sync_error', 300)->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('google_reviews');
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn([
            'google_address', 'google_title', 'google_cid', 'google_rating', 'google_review_count', 'google_rating_breakdown',
            'reviews_synced_at', 'reviews_full_at', 'reviews_requested_at', 'reviews_claimed_at', 'reviews_claimed_by', 'reviews_fail_count', 'reviews_sync_error',
        ]));
    }
};
