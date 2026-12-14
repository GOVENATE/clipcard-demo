<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('accounts', function (Blueprint $t) {
            $t->string('stripe_customer_id')->nullable()->index();
            $t->string('stripe_subscription_id')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('accounts', function (Blueprint $t) {
            $t->dropColumn(['stripe_customer_id', 'stripe_subscription_id']);
        });
    }
};
