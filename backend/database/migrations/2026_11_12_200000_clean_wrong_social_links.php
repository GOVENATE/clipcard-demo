<?php

use App\Models\Page;
use Illuminate\Database\Migrations\Migration;

// Quita enlaces de Facebook que no eran del negocio (enlaces internos de Instagram como facebook.com/ig_xsite_user_info).
return new class extends Migration
{
    public function up(): void
    {
        Page::query()->each(function (Page $p) {
            $links = $p->links ?? [];
            if (preg_match('~facebook\.com/ig_~i', (string) ($links['facebook'] ?? ''))) {
                $links['facebook'] = null;
                $p->update(['links' => $links]);
            }
        });
    }

    public function down(): void {}
};
