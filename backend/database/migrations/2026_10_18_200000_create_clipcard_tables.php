<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('accounts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('name');
            $t->string('email')->nullable();
            $t->string('phone')->nullable();
            $t->string('plan')->default('Básico');
            $t->string('status')->default('Activo');
            $t->json('businesses')->nullable();
            $t->timestamps();
        });

        Schema::create('lots', function (Blueprint $t) {
            $t->string('id')->primary();
            $t->string('name');
            $t->string('product');
            $t->string('chip');
            $t->text('notes')->nullable();
            $t->unsignedInteger('from_n');
            $t->unsignedInteger('to_n');
            $t->timestamps();
        });

        Schema::create('orders', function (Blueprint $t) {
            $t->string('id')->primary();
            $t->foreignId('account_id')->constrained()->cascadeOnDelete();
            $t->string('product');
            $t->unsignedInteger('qty');
            $t->string('plan')->default('Básico');
            $t->string('status')->default('Pedido recibido');
            $t->string('tracking')->nullable();
            $t->json('shipping')->nullable();
            $t->timestamps();
        });

        Schema::create('cards', function (Blueprint $t) {
            $t->string('id')->primary();
            $t->string('public_id')->unique();
            $t->string('activation_code')->unique();
            $t->string('product');
            $t->string('chip');
            $t->string('uid')->nullable()->unique();
            $t->string('lot_id')->index();
            $t->string('status')->default('Pendiente de programación')->index();
            $t->foreignId('account_id')->nullable()->constrained()->nullOnDelete();
            $t->string('order_id')->nullable()->index();
            $t->string('name')->nullable();
            $t->string('business')->nullable();
            $t->string('destination')->nullable();
            $t->text('destination_url')->nullable();
            $t->timestamps();
        });

        Schema::create('card_events', function (Blueprint $t) {
            $t->id();
            $t->string('card_id')->index();
            $t->string('label');
            $t->timestamp('created_at')->useCurrent();
        });

        Schema::create('subscriptions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('account_id')->constrained()->cascadeOnDelete();
            $t->string('plan')->default('Básico');
            $t->string('status')->default('Activa');
            $t->date('start_at');
            $t->date('renewal_at')->nullable();
            $t->timestamps();
        });

        Schema::create('scans', function (Blueprint $t) {
            $t->id();
            $t->string('card_id')->index();
            $t->string('src');
            $t->string('destination')->nullable();
            $t->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        foreach (['scans', 'subscriptions', 'card_events', 'cards', 'orders', 'lots', 'accounts'] as $t) Schema::dropIfExists($t);
    }
};
