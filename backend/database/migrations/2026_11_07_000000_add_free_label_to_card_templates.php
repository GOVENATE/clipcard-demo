<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Editor de plantillas libre: el ID se coloca donde se quiera (x, y), con tamaño, alineación y color propios,
// y el cuadro del QR tiene su propio color de fondo. label_color null = automático (según el fondo).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('card_templates', function (Blueprint $t) {
            $t->float('label_x')->default(0.95)->after('label_y');           // ancla horizontal del ID / ancho
            $t->float('label_size')->default(0.03)->after('label_x');        // alto de la letra / ancho
            $t->string('label_align', 6)->default('right')->after('label_size'); // left | center | right respecto a label_x
            $t->string('qr_bg', 7)->default('#FFFFFF')->after('qr_size');
            $t->string('label_color', 7)->nullable()->default(null)->change();
        });

        // Antes el ID salía siempre abajo a la derecha, con letra del 2.2 % del alto y color automático.
        foreach (DB::table('card_templates')->get() as $row) {
            DB::table('card_templates')->where('id', $row->id)->update([
                'label_y' => $row->label_y ?? 0.95,
                'label_size' => round(0.022 * $row->height / max(1, $row->width), 4),
                'label_color' => $row->label_color === '#9AA3B8' ? null : $row->label_color,
            ]);
        }
    }

    public function down(): void
    {
        Schema::table('card_templates', fn (Blueprint $t) => $t->dropColumn(['label_x', 'label_size', 'label_align', 'qr_bg']));
    }
};
