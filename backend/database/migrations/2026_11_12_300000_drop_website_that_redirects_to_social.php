<?php

use App\Models\Page;
use Illuminate\Database\Migrations\Migration;

// Blu Coffee: su dominio redirige a su Instagram, así que "Sitio web" repetía Instagram. Se quita en esos casos conocidos.
return new class extends Migration
{
    public function up(): void
    {
        Page::query()->each(function (Page $p) {
            $links = $p->links ?? [];
            if (($links['website'] ?? null) && ($links['instagram'] ?? null) && preg_match('~^https?://(www\.)?blucoffeemx\.com/?$~i', $links['website'])) {
                $links['website'] = null;
                $p->update(['links' => $links]);
            }
        });
    }

    public function down(): void {}
};
