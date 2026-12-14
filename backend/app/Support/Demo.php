<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Carbon;

// Demo pública (se prende con DEMO_MODE=true).
// Los usuarios de la demo los crea DemoSeeder con correos @demo.test. Así, aunque alguien
// prendiera DEMO_MODE en producción, esos usuarios no existirían y nadie podría entrar con un clic.
class Demo
{
    const DOMAIN = 'demo.test';

    // Rol que se elige en la pantalla de entrada => usuario de la demo. Por ahora solo el dueño del negocio.
    const ROLES = [
        'cliente' => [
            'email' => 'negocio@demo.test',
            'label' => 'Negocio',
            'hint' => 'Su panel: escaneos, MiniWeb, menú, lealtad y reseñas',
        ],
    ];

    public static function enabled(): bool
    {
        return (bool) config('clipcard.demo.enabled');
    }

    // Cada cuántos minutos se reinicia.
    public static function minutes(): int
    {
        return (int) config('clipcard.demo.minutes');
    }

    // Cuándo es el próximo reinicio. Igual que el cron "*/20 * * * *": el siguiente múltiplo de los minutos en el reloj.
    public static function nextReset(?Carbon $now = null): Carbon
    {
        $now ??= now();
        $minutes = self::minutes();
        $hourStart = $now->copy()->startOfHour();
        $nextHour = $now->copy()->startOfHour()->addHour();

        $slotsPassed = intdiv((int) $now->diffInMinutes($hourStart, true), $minutes) + 1;
        $next = $hourStart->addMinutes($slotsPassed * $minutes);

        // Si los minutos no dividen exacto la hora (por ejemplo 25), el cron vuelve a empezar en el minuto 0.
        if ($next->gt($nextHour)) {
            return $nextHour;
        }

        return $next;
    }

    public static function isDemoUser(?User $user): bool
    {
        return $user && str_ends_with(strtolower($user->email), '@'.self::DOMAIN);
    }
}
