<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;

// Un clic dentro de la mini web: qué botón se tocó, en qué página y desde qué tarjeta.
class PageClick extends Model
{
    public $timestamps = false;
    protected $guarded = [];
    protected $casts = ['created_at' => 'datetime'];

    // Botones que se guardan y su nombre para los reportes.
    const LABELS = [
        'wifi' => 'WiFi',
        'wifi_copy' => 'Copiaron la contraseña del WiFi',
        'wifi_connect' => 'Tocaron Conectar WiFi',
        'menu' => 'Menú digital',
        'menu_item' => 'Vieron un platillo del menú',
        'menu_ai' => 'Abrieron el asistente IA del menú',
        'promos' => 'Promociones',
        'reviews' => 'Reseñas (encuesta)',
        'google' => 'Fueron a Google a reseñar',
        'social' => 'Redes sociales',
        'loyalty' => 'Programa de lealtad',
        'roulette' => 'Ruleta de premios',
        'roulette_spin' => 'Giraron la ruleta',
        'whatsapp_channel' => 'Abrieron el canal de WhatsApp',
        'social:instagram' => 'Instagram',
        'social:facebook' => 'Facebook',
        'social:tiktok' => 'TikTok',
        'social:whatsapp' => 'WhatsApp',
        'social:website' => 'Sitio web',
        'promo:1' => 'Promoción 1',
        'promo:2' => 'Promoción 2',
        'promo:3' => 'Promoción 3',
        'promo:4' => 'Promoción 4',
        'review_stars:1' => 'Calificaron con 1 estrella',
        'review_stars:2' => 'Calificaron con 2 estrellas',
        'review_stars:3' => 'Calificaron con 3 estrellas',
        'review_stars:4' => 'Calificaron con 4 estrellas',
        'review_stars:5' => 'Calificaron con 5 estrellas',
    ];

    public static function label(string $target): string
    {
        return self::LABELS[$target] ?? $target;
    }

    // Clics que ve el dueño actual. Igual que con los escaneos, los de antes de que
    // la tarjeta cambiara de dueño no cuentan.
    public static function owned(array $pageIds)
    {
        return self::query()
            ->from('page_clicks as k')
            ->whereIn('k.page_id', $pageIds)
            ->leftJoin('cards as c', 'c.id', '=', 'k.card_id')
            ->where(function ($query) {
                $query->whereNull('c.reset_at')->orWhereColumn('k.created_at', '>=', 'c.reset_at');
            })
            ->select('k.*');
    }

    // Clics por botón y por día, y el total del periodo anterior (del mismo largo) para comparar.
    public static function summary(array $pageIds, \DateTimeInterface $from, \DateTimeInterface $to): array
    {
        $from = Carbon::instance($from)->startOfDay();
        $to = Carbon::instance($to)->endOfDay();
        $days = (int) $from->diffInDays($to) + 1;

        $clicks = self::owned($pageIds)
            ->whereBetween('k.created_at', [$from, $to])
            ->get(['k.target', 'k.created_at']);

        $prevFrom = $from->copy()->subDays($days);
        $prevTo = $from->copy()->subSecond();
        $previousTotal = self::owned($pageIds)->whereBetween('k.created_at', [$prevFrom, $prevTo])->count();

        // Por botón, de más a menos clics.
        $countByTarget = $clicks->groupBy('target')->map->count()->sortDesc();
        $targets = [];
        foreach ($countByTarget as $target => $count) {
            $targets[] = ['target' => $target, 'label' => self::label($target), 'count' => $count];
        }

        // Por día (incluye los días sin clics).
        $countByDay = [];
        for ($i = 0; $i < $days; $i++) {
            $countByDay[$from->copy()->addDays($i)->toDateString()] = 0;
        }
        foreach ($clicks as $click) {
            $date = Carbon::parse($click->created_at)->toDateString();
            if (isset($countByDay[$date])) {
                $countByDay[$date]++;
            }
        }

        $daily = [];
        foreach ($countByDay as $date => $count) {
            $daily[] = ['date' => $date, 'count' => $count];
        }

        return [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'total' => $clicks->count(),
            'previous' => $previousTotal,
            'targets' => $targets,
            'daily' => $daily,
        ];
    }
}
