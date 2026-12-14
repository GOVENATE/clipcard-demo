<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Módulo tienda (landing): pedidos con pago en línea, mensajes de contacto y leads.
// Los pedidos del panel siguen en `orders`; estos son los que llegan desde example.com.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shop_orders', function (Blueprint $t) {
            $t->string('id')->primary();
            $t->json('items');
            $t->json('design');
            $t->json('contact')->nullable();
            $t->boolean('personalized')->default(false);
            $t->unsignedInteger('subtotal');
            $t->unsignedInteger('personalization');
            $t->unsignedInteger('total');
            $t->string('currency', 3)->default('MXN');
            $t->string('status')->default('pending_payment')->index();
            $t->string('payment_ref')->nullable()->index();
            $t->timestamps();
        });

        Schema::create('shop_messages', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('email');
            $t->string('phone')->nullable();
            $t->text('message');
            $t->timestamps();
        });

        Schema::create('shop_leads', function (Blueprint $t) {
            $t->id();
            $t->string('email');
            $t->string('source');
            $t->json('metadata')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['shop_leads', 'shop_messages', 'shop_orders'] as $t) Schema::dropIfExists($t);
    }
};
