<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Placas grabadas con láser (WiFi): QR solo en negro, una palabra al centro del QR, un texto fijo junto al ID y el tamaño real de la pieza.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('card_templates', function (Blueprint $t) {
            $t->boolean('qr_mono')->default(false);
            $t->string('qr_center', 12)->nullable();
            $t->string('tag_text', 30)->nullable();
            $t->float('tag_x')->default(0.15);
            $t->float('width_mm')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('card_templates', fn (Blueprint $t) => $t->dropColumn(['qr_mono', 'qr_center', 'tag_text', 'tag_x', 'width_mm']));
    }
};
