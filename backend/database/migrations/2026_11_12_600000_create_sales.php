<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Ventas en campo: el admin asigna tarjetas a cada vendedor; al activarla con el negocio se registra el cobro
// (efectivo o transferencia) y, en efectivo, si el vendedor ya lo entregó.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', function (Blueprint $t) {
            $t->foreignId('assigned_vendor_id')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('assigned_at')->nullable();
        });

        Schema::create('sales', function (Blueprint $t) {
            $t->id();
            $t->string('card_id')->unique();
            $t->foreignId('vendor_id')->constrained('users')->cascadeOnDelete();
            $t->string('plan', 20)->nullable();
            $t->unsignedInteger('price');
            $t->string('method', 20); // efectivo | transferencia
            $t->string('reference', 120)->nullable();
            $t->unsignedBigInteger('account_id')->nullable();
            $t->timestamp('received_at');
            $t->timestamp('deposited_at')->nullable(); // efectivo entregado a la empresa
            $t->timestamps();
            $t->index(['vendor_id', 'method', 'deposited_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sales');
        Schema::table('cards', function (Blueprint $t) {
            $t->dropConstrainedForeignId('assigned_vendor_id');
            $t->dropColumn('assigned_at');
        });
    }
};
