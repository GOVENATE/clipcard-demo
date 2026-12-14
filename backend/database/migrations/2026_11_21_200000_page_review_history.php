<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Calificación y número de reseñas de Google de cada negocio en el tiempo: el punto de partida (línea base) y una foto por día.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pages', function (Blueprint $t) {
            $t->decimal('baseline_rating', 2, 1)->nullable()->after('google_rating_breakdown');
            $t->unsignedInteger('baseline_review_count')->nullable()->after('baseline_rating');
            $t->timestamp('baseline_at')->nullable()->after('baseline_review_count');
        });
        Schema::create('page_review_snapshots', function (Blueprint $t) {
            $t->id();
            $t->foreignId('page_id')->constrained()->cascadeOnDelete();
            $t->date('taken_on');
            $t->decimal('rating', 2, 1)->nullable();
            $t->unsignedInteger('review_count')->nullable();
            $t->json('breakdown')->nullable();
            $t->unique(['page_id', 'taken_on']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('page_review_snapshots');
        Schema::table('pages', fn (Blueprint $t) => $t->dropColumn(['baseline_rating', 'baseline_review_count', 'baseline_at']));
    }
};
