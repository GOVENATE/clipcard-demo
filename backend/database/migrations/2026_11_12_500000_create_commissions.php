<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Vendedores: cambio de contraseña obligatorio la primera vez, comisión fija por tarjeta vendida y pagos registrados.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', fn (Blueprint $t) => $t->boolean('must_change_password')->default(false));

        Schema::create('app_settings', function (Blueprint $t) {
            $t->string('key', 80)->primary();
            $t->text('value')->nullable();
            $t->timestamps();
        });

        Schema::create('payouts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('vendor_id')->constrained('users')->cascadeOnDelete();
            $t->unsignedInteger('amount');
            $t->unsignedInteger('cards');
            $t->string('note', 200)->nullable();
            $t->foreignId('paid_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamp('paid_at');
            $t->timestamps();
        });

        Schema::create('commissions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('vendor_id')->constrained('users')->cascadeOnDelete();
            $t->string('card_id')->unique(); // una sola comisión por tarjeta
            $t->unsignedBigInteger('account_id')->nullable();
            $t->unsignedInteger('amount'); // pesos, el monto vigente cuando se vendió
            $t->timestamp('earned_at');
            $t->foreignId('payout_id')->nullable()->constrained('payouts')->nullOnDelete();
            $t->timestamps();
            $t->index(['vendor_id', 'payout_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('commissions');
        Schema::dropIfExists('payouts');
        Schema::dropIfExists('app_settings');
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('must_change_password'));
    }
};
