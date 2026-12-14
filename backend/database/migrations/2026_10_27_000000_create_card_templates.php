<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Plantillas de impresión (diseño exportado de Canva) y la que usa cada lote.
// La caja del QR y la línea del número van en fracciones de la imagen (0-1) para no depender de la resolución.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('card_templates', function (Blueprint $t) {
            $t->id();
            $t->string('name', 120);
            $t->string('image_path');
            $t->unsignedInteger('width');
            $t->unsignedInteger('height');
            $t->float('qr_x');       // izquierda de la caja del QR / ancho
            $t->float('qr_y');       // arriba de la caja del QR / alto
            $t->float('qr_size');    // lado de la caja del QR / ancho
            $t->float('label_y')->nullable(); // centro del número de serie / alto (null = sin número)
            $t->string('label_color', 7)->default('#9AA3B8');
            $t->timestamps();
        });
        Schema::table('lots', fn (Blueprint $t) => $t->foreignId('template_id')->nullable()->after('notes')->constrained('card_templates')->nullOnDelete());
    }

    public function down(): void
    {
        Schema::table('lots', fn (Blueprint $t) => $t->dropConstrainedForeignId('template_id'));
        Schema::dropIfExists('card_templates');
    }
};
