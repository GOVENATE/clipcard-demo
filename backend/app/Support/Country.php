<?php

namespace App\Support;

use App\Models\User;

// País que ve quien está usando el panel.
// El admin "Máster" ve todo (o el país que elija con el header X-Country).
// Un admin normal o un vendedor solo ve el suyo.
class Country
{
    const ALL = ['MX', 'CO'];
    const NAMES = ['MX' => 'México', 'CO' => 'Colombia'];
    const CURRENCY = ['MX' => 'MXN', 'CO' => 'COP'];

    public static function isMaster(?User $user): bool
    {
        return $user && $user->role === 'admin' && $user->staff_role === 'Máster';
    }

    // null = todos los países.
    public static function viewer(?User $user = null): ?string
    {
        $user ??= auth()->user();
        if (! $user) {
            return null;
        }

        if (self::isMaster($user)) {
            $chosen = strtoupper((string) request()->header('X-Country'));

            return in_array($chosen, self::ALL, true) ? $chosen : null;
        }

        return $user->country ?: 'MX';
    }

    // País para lo que se crea: el que eligió Máster o el de quien lo crea.
    public static function forNew(?User $user = null): string
    {
        return self::viewer($user) ?? 'MX';
    }

    // Filtra una consulta por país (si hay que filtrar).
    public static function scope($query, string $column = 'country')
    {
        $country = self::viewer();
        if ($country) {
            return $query->where($column, $country);
        }

        return $query;
    }
}
