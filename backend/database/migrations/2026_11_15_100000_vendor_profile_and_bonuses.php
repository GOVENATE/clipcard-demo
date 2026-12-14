<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Perfil del vendedor (zona, meta mensual y comisión propia) e incentivos tipo "vende N al mes y gana $X extra".
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('zone', 80)->nullable();
            $t->unsignedInteger('monthly_goal')->nullable();
            $t->unsignedInteger('commission_rate')->nullable(); // null = la comisión general
        });
        Schema::create('bonus_tiers', function (Blueprint $t) {
            $t->id();
            $t->unsignedInteger('cards');  // ventas cobradas en el mes
            $t->unsignedInteger('amount'); // pesos extra
            $t->timestamps();
        });
        Schema::create('bonuses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('vendor_id')->constrained('users')->cascadeOnDelete();
            $t->string('month', 7); // YYYY-MM
            $t->unsignedInteger('cards');
            $t->unsignedInteger('amount');
            $t->timestamp('earned_at');
            $t->foreignId('payout_id')->nullable()->constrained('payouts')->nullOnDelete();
            $t->timestamps();
            $t->unique(['vendor_id', 'month', 'cards']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bonuses');
        Schema::dropIfExists('bonus_tiers');
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['zone', 'monthly_goal', 'commission_rate']));
    }
};
