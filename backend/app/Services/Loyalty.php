<?php

namespace App\Services;

use App\Models\Card;
use App\Models\LoyaltyStamp;
use App\Models\Page;
use Illuminate\Validation\ValidationException;

// Programa de lealtad con sellos: ver el estado, sumar un sello y canjear el premio.
// Lo usan la tarjeta del cliente y el panel del negocio.
class Loyalty
{
    // Horas que tienen que pasar entre un sello y otro.
    const COOLDOWN_HOURS = 6;

    // Sellos de regalo al unirse por primera vez.
    const WELCOME_STAMPS = 2;

    // Niveles según cuántas tarjetas ha llenado: [tarjetas mínimas, clave, nombre].
    const LEVELS = [
        [0, 'bronce', 'Bronce'],
        [1, 'plata', 'Plata'],
        [3, 'oro', 'Oro'],
    ];

    // Nivel actual, el siguiente y cuántas tarjetas le faltan para llegar.
    public static function level(int $rewards): array
    {
        $current = self::LEVELS[0];
        $next = null;

        foreach (self::LEVELS as $level) {
            if ($rewards >= $level[0]) {
                $current = $level;
            } elseif (! $next) {
                $next = $level;
            }
        }

        return [
            'key' => $current[1],
            'name' => $current[2],
            'next' => $next ? $next[2] : null,
            'toNext' => $next ? $next[0] - $rewards : 0,
        ];
    }

    public static function community(Page $page): ?string
    {
        return $page->loyalty['community'] ?? null;
    }

    // Cuántos sellos se necesitan para el premio (8 si el negocio no lo cambió).
    public static function goal(Page $page): int
    {
        return (int) ($page->loyalty['goal'] ?? 8);
    }

    // Está activo si la sección está encendida y hay un premio.
    public static function active(Page $page): bool
    {
        $sectionOn = $page->sections['loyalty'] ?? false;

        return $sectionOn && ! empty($page->loyalty['reward']);
    }

    // ID de la tarjeta que abre la mini página. Prefiero una tarjeta normal antes que una placa.
    public static function publicId(Page $page): ?string
    {
        $cards = Card::where('page_id', $page->id)
            ->where('status', 'Activa')
            ->get(['public_id', 'product']);

        $card = $cards->firstWhere('product', '!=', 'Placa') ?? $cards->first();

        return $card?->public_id;
    }

    public static function cardUrl(Page $page, LoyaltyStamp $member, ?string $publicId = null): string
    {
        $publicId = $publicId ?? self::publicId($page) ?? 'X';

        return config('clipcard.app_url')."/r/{$publicId}/lealtad/".$member->ensureToken();
    }

    public static function state(Page $page, ?LoyaltyStamp $member): array
    {
        $goal = self::goal($page);
        $savedStamps = (int) ($member->stamps ?? 0);
        $rewards = (int) ($member->rewards ?? 0);

        // Si el negocio bajó la meta, los sellos que sobran no se pierden: pasan a la siguiente tarjeta.
        $stamps = min($savedStamps, $goal);

        return [
            'stamps' => $stamps,
            'extra' => max(0, $savedStamps - $goal),
            'goal' => $goal,
            'paused' => ! self::active($page),
            'reward' => $page->loyalty['reward'] ?? null,
            'complete' => $stamps >= $goal,
            'rewards' => $rewards,
            'level' => self::level($rewards),
        ];
    }

    private static function canStampAgain(LoyaltyStamp $member): bool
    {
        if (! $member->last_stamp_at) {
            return true;
        }

        return $member->last_stamp_at->lte(now()->subHours(self::COOLDOWN_HOURS));
    }

    // Datos de un miembro para el panel.
    public static function member(Page $page, LoyaltyStamp $member): array
    {
        $joined = $member->joined_at ?? $member->created_at;

        return [
            'token' => $member->token,
            'name' => $member->name,
            'phone' => $member->phone,
            ...self::state($page, $member),
            'lastStampAt' => $member->last_stamp_at?->toIso8601String(),
            'joinedAt' => $joined?->toIso8601String(),
            'canStamp' => self::canStampAgain($member),
        ];
    }

    private static function fail(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }

    public static function stamp(Page $page, LoyaltyStamp $member, string $field = 'phone'): LoyaltyStamp
    {
        if (! self::active($page)) {
            self::fail($field, 'Tu tarjeta de lealtad está en pausa. Actívala para sumar sellos.');
        }
        if ($member->stamps >= self::goal($page)) {
            self::fail($field, 'Ya completó sus sellos: canjea el premio.');
        }
        if (! self::canStampAgain($member)) {
            self::fail($field, 'Ya recibió un sello hace poco. Intenta más tarde.');
        }

        $member->update([
            'stamps' => $member->stamps + 1,
            'last_stamp_at' => now(),
        ]);

        return $member;
    }

    public static function redeem(Page $page, LoyaltyStamp $member, string $field = 'phone'): LoyaltyStamp
    {
        $goal = self::goal($page);
        if ($member->stamps < $goal) {
            self::fail($field, 'Aún no completa los sellos.');
        }

        $levelBefore = self::level($member->rewards)['key'];

        $member->update([
            'stamps' => max(0, $member->stamps - $goal),
            'rewards' => $member->rewards + 1,
        ]);

        // Si con esta tarjeta subió de nivel, el panel lo celebra.
        $levelAfter = self::level($member->rewards);
        $member->levelUp = $levelAfter['key'] !== $levelBefore ? $levelAfter['name'] : null;

        return $member;
    }
}
