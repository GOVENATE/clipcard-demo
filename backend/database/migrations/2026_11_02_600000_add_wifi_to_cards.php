<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', function (Blueprint $t) {
            $t->string('wifi_ssid', 64)->nullable();
            $t->text('wifi_password')->nullable(); // cifrada (cast 'encrypted' en Card)
        });
    }

    public function down(): void
    {
        Schema::table('cards', fn (Blueprint $t) => $t->dropColumn(['wifi_ssid', 'wifi_password']));
    }
};
