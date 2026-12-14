<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

// Un giro de la ruleta: qué salió y, si ganó, el código para cobrar el premio en el negocio.
class RouletteSpin extends Model
{
    protected $guarded = [];

    protected $casts = [
        'redeemed_at' => 'datetime',
        'redeem_from' => 'datetime',
        'expires_at' => 'datetime',
    ];

    // Cada cuántos días se puede volver a girar. "once" = solo una vez.
    const FREQUENCIES = ['day' => 1, 'week' => 7, 'month' => 30, 'once' => null];

    const COLORS = ['#7C3AED', '#F59E0B', '#10B981', '#EF4444', '#3B82F6', '#EC4899', '#14B8A6', '#F97316'];
    const NO_PRIZE = 'Sigue intentando';

    // Por defecto el premio se cobra a partir de mañana y durante 3 días (así el cliente regresa).
    const REDEEM_AFTER = 1;
    const REDEEM_DAYS = 3;

    // Desde cuándo y hasta cuándo se puede cobrar un premio ganado en $wonAt.
    public static function window(Page $page, ?Carbon $wonAt = null): array
    {
        $daysAfter = (int) ($page->roulette['redeemAfter'] ?? self::REDEEM_AFTER);
        $daysAfter = max(0, min(7, $daysAfter));

        $daysToRedeem = (int) ($page->roulette['redeemDays'] ?? self::REDEEM_DAYS);
        $daysToRedeem = max(1, min(30, $daysToRedeem));

        $from = ($wonAt ?? now())->copy()->startOfDay()->addDays($daysAfter);
        $until = $from->copy()->addDays($daysToRedeem - 1)->endOfDay();

        return [$from, $until];
    }

    // Por qué no se puede entregar el premio hoy. null = sí se puede.
    public function redeemError(): ?string
    {
        if ($this->redeemed_at) {
            return 'Ese premio ya se entregó el '.$this->redeemed_at->format('d/m/Y').'.';
        }
        if ($this->redeem_from && now()->lt($this->redeem_from)) {
            return 'Este premio se canjea a partir del '.$this->redeem_from->format('d/m/Y').'.';
        }
        if ($this->expires_at && now()->gt($this->expires_at)) {
            return 'Este premio venció el '.$this->expires_at->format('d/m/Y').'.';
        }

        return null;
    }

    // Las casillas de la ruleta: los premios con probabilidad mayor a 0,
    // más "Sigue intentando" con lo que falte para llegar a 100.
    public static function slices(Page $page): array
    {
        $slices = [];
        $totalChance = 0;

        foreach ($page->roulette['prizes'] ?? [] as $prize) {
            $label = trim($prize['label'] ?? '');
            $chance = (int) ($prize['chance'] ?? 0);
            if ($label === '' || $chance <= 0) {
                continue;
            }
            $slices[] = ['label' => $label, 'chance' => $chance];
            $totalChance += $chance;
        }

        $rest = max(0, 100 - $totalChance);
        if ($rest > 0) {
            $slices[] = ['label' => self::NO_PRIZE, 'chance' => $rest, 'empty' => true];
        }

        // Un color para cada casilla (si hay más de 8, se repiten).
        foreach ($slices as $i => $slice) {
            $slices[$i]['color'] = self::COLORS[$i % count(self::COLORS)];
        }

        return $slices;
    }

    // Cuándo puede volver a girar ese celular. null = ya puede.
    public static function nextAt(Page $page, string $device): ?Carbon
    {
        $lastSpin = self::where('page_id', $page->id)
            ->where('device', $device)
            ->latest('id')
            ->first();
        if (! $lastSpin) {
            return null;
        }

        $frequency = $page->roulette['frequency'] ?? 'day';
        if ($frequency === 'once') {
            return Carbon::create(9999); // nunca
        }

        $days = self::FREQUENCIES[$frequency] ?? 1;
        $next = $lastSpin->created_at->copy()->addDays($days)->startOfDay();

        return $next->isFuture() ? $next : null;
    }

    // Elige una casilla según su probabilidad. Lo decide el servidor, no el celular.
    public static function draw(array $slices): int
    {
        $total = array_sum(array_column($slices, 'chance')) ?: 1;
        $random = random_int(1, $total);

        foreach ($slices as $i => $slice) {
            $random -= $slice['chance'];
            if ($random <= 0) {
                return $i;
            }
        }

        return count($slices) - 1;
    }

    public static function newCode(): string
    {
        do {
            $code = strtoupper(Str::random(6));
        } while (self::where('code', $code)->exists());

        return $code;
    }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'prize' => $this->prize,
            'code' => $this->code,
            'date' => $this->created_at->toIso8601String(),
            'redeemedAt' => $this->redeemed_at?->toIso8601String(),
            'redeemFrom' => $this->redeem_from?->toIso8601String(),
            'expiresAt' => $this->expires_at?->toIso8601String(),
        ];
    }
}
