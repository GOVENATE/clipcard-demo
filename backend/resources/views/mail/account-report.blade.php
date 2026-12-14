@php
    $c = $report['current']; $p = $report['previous']; $s = $report['start']['stats']; $n = $report['now']; $since = $report['sinceStart'];
    $label = $report['period'] === 'week' ? 'la semana' : 'el mes';
    $prevLabel = $report['period'] === 'week' ? 'semana anterior' : 'mes anterior';
    $diff = function ($now, $before) { $d = (int) $now - (int) $before; return $d > 0 ? "+$d" : ($d < 0 ? (string) $d : '='); };
    $stars = fn ($v) => $v === null ? '—' : number_format((float) $v, 1).' ★';
@endphp
<x-mail::message>
# Hola, {{ $report['account'] }}

Así le fue a tu ClipCard en {{ $label }} del **{{ $report['from']->format('d/m/Y') }}** al **{{ $report['to']->format('d/m/Y') }}**.

<x-mail::table>
| | Este periodo | {{ ucfirst($prevLabel) }} | Cambio |
|:--|--:|--:|--:|
| Escaneos | {{ $c['scans'] }} | {{ $p['scans'] }} | {{ $diff($c['scans'], $p['scans']) }} |
| Clics en tu mini web | {{ $c['clicks'] }} | {{ $p['clicks'] }} | {{ $diff($c['clicks'], $p['clicks']) }} |
| Calificaciones en la encuesta | {{ $c['surveys'] }} | {{ $p['surveys'] }} | {{ $diff($c['surveys'], $p['surveys']) }} |
| Enviadas a Google | {{ $c['toGoogle'] }} | {{ $p['toGoogle'] }} | {{ $diff($c['toGoogle'], $p['toGoogle']) }} |
| Reseñas nuevas en Google | {{ $c['googleNew'] }} | {{ $p['googleNew'] }} | {{ $diff($c['googleNew'], $p['googleNew']) }} |
</x-mail::table>

@if ($c['surveys'])
Promedio de la encuesta: **{{ $stars($c['average']) }}**.@if ($c['saved']) {{ $c['saved'] }} {{ $c['saved'] === 1 ? 'opinión baja se quedó' : 'opiniones bajas se quedaron' }} en privado en vez de llegar a Google.@endif

@endif
## Desde que empezaste ({{ $report['start']['date']->format('d/m/Y') }})

<x-mail::table>
| | Al empezar | Hoy |
|:--|--:|--:|
| Reseñas en Google | {{ (int) ($s['googleCount'] ?? 0) }} | {{ (int) $n['googleCount'] }} |
| Calificación en Google | {{ $stars($s['googleRating'] ?? null) }} | {{ $stars($n['googleRating']) }} |
| Escaneos acumulados | {{ (int) ($s['scans'] ?? 0) }} | {{ $n['scans'] }} |
| Clics acumulados | {{ (int) ($s['clicks'] ?? 0) }} | {{ $n['clicks'] }} |
</x-mail::table>

Desde tu foto de arranque tu ClipCard suma **{{ $since['scans'] }} escaneos**, **{{ $since['clicks'] }} clics** y **{{ $since['surveys'] }} calificaciones**.

<x-mail::button :url="rtrim((string) config('clipcard.app_url', config('app.url')), '/')">
Ver mi panel
</x-mail::button>

Gracias por confiar en ClipCard.
</x-mail::message>
