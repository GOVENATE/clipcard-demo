<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Menú digital: categorías editables (Bebidas, Alimentos, Postres…) con sus platillos, foto y precio.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('menu_categories', function (Blueprint $t) {
            $t->id();
            $t->foreignId('page_id')->constrained()->cascadeOnDelete();
            $t->string('name', 60);
            $t->string('emoji', 16)->nullable();
            $t->unsignedSmallInteger('position')->default(0);
            $t->boolean('visible')->default(true);
            $t->timestamps();
            $t->index(['page_id', 'position']);
        });
        Schema::create('menu_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('page_id')->constrained()->cascadeOnDelete();
            $t->foreignId('category_id')->constrained('menu_categories')->cascadeOnDelete();
            $t->string('name', 100);
            $t->string('description', 400)->nullable();
            $t->decimal('price', 10, 2)->nullable();
            $t->string('price_note', 60)->nullable();
            $t->string('image', 2000)->nullable();
            $t->json('tags')->nullable();
            $t->boolean('available')->default(true);
            $t->boolean('featured')->default(false);
            $t->unsignedSmallInteger('position')->default(0);
            $t->timestamps();
            $t->index(['category_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('menu_items');
        Schema::dropIfExists('menu_categories');
    }
};
