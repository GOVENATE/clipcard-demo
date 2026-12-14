<?php

namespace App\Models;

use App\Services\PageStats;
use Illuminate\Database\Eloquent\Model;

// "Foto inicial" de una cuenta: sus estadísticas el día que se ligó su primera tarjeta.
// Se toma una sola vez y no cambia. Los reportes por correo comparan contra ella.
class AccountSnapshot extends Model
{
    protected $guarded = [];
    protected $casts = ['taken_at' => 'datetime', 'stats' => 'array'];

    // Regresa [ids de tarjetas, ids de páginas] de la cuenta.
    // Incluye las páginas de sus tarjetas aunque todavía no estén a su nombre.
    public static function scope(int $accountId): array
    {
        $cards = Card::where('account_id', $accountId)->get(['id', 'page_id']);

        $pageIds = Page::where('account_id', $accountId)
            ->pluck('id')
            ->merge($cards->pluck('page_id')->filter())
            ->unique()
            ->values()
            ->all();

        return [$cards->pluck('id')->all(), $pageIds];
    }

    // Toma la foto si la cuenta todavía no tiene una. Regresa la foto de la cuenta (nueva o la que ya existía).
    public static function capture(int $accountId): self
    {
        $existing = self::where('account_id', $accountId)->first();
        if ($existing) {
            return $existing;
        }

        [$cardIds, $pageIds] = self::scope($accountId);
        $now = now();

        return self::firstOrCreate(
            ['account_id' => $accountId],
            ['taken_at' => $now, 'stats' => PageStats::period($cardIds, $pageIds, null, $now)]
        );
    }
}
