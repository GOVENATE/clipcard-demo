<?php

namespace App\Services;

use App\Models\GoogleReview;
use App\Models\Page;
use App\Models\PageReviewSnapshot;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

// Trae las reseñas de Google de cada negocio.
// Un servicio aparte ("reviews") pregunta todo el tiempo a quién le toca, y aquí se decide:
// primero los que pidieron "Actualizar ahora" y luego el que lleva más tiempo sin revisarse.
// Cuando un negocio se toma, queda "apartado" unos minutos (lease). Si el servicio se cae,
// el apartado vence y el negocio vuelve a la fila solo.
class ReviewSync
{
    // Minutos que dura apartado un negocio mientras se revisa.
    const LEASE_MINUTES = 10;

    // Minutos mínimos entre dos "Actualizar ahora" del mismo negocio.
    const REFRESH_COOLDOWN_MINUTES = 5;

    // Cuántas reseñas se muestran (las más nuevas).
    const SHOWN = 10;

    public static function minInterval(): int
    {
        return max(1, (int) config('services.reviews.min_interval_minutes', 15));
    }

    // Negocios que se pueden revisar: tienen ficha de Google y no están bloqueados.
    private static function eligible()
    {
        return Page::query()
            ->whereNull('blocked_at')
            ->where(function ($query) {
                $query->whereNotNull('place_id')->orWhere('google_review_url', 'like', '%placeid=%');
            });
    }

    // Aparta el siguiente negocio y regresa qué hay que buscar. Regresa null si no hay nada pendiente.
    public static function claim(string $workerId): ?array
    {
        $now = now();
        $leaseLimit = $now->copy()->subMinutes(self::LEASE_MINUTES);
        $notClaimed = function ($query) use ($leaseLimit) {
            $query->whereNull('reviews_claimed_at')->orWhere('reviews_claimed_at', '<', $leaseLimit);
        };
        $dueBefore = $now->copy()->subMinutes(self::minInterval());

        $candidates = self::eligible()
            ->where($notClaimed)
            ->where(function ($query) use ($dueBefore) {
                $query->whereNotNull('reviews_requested_at')
                    ->orWhereNull('reviews_synced_at')
                    ->orWhere('reviews_synced_at', '<', $dueBefore);
            })
            // Primero los que pidieron actualizar, luego los que nunca se revisaron, luego los más viejos.
            ->orderByRaw('reviews_requested_at IS NULL')
            ->orderBy('reviews_requested_at')
            ->orderByRaw('reviews_synced_at IS NOT NULL')
            ->orderBy('reviews_synced_at')
            ->limit(10)
            ->get();

        foreach ($candidates as $page) {
            if (self::isWaitingAfterErrors($page, $now)) {
                continue;
            }

            // Lo aparto con un solo UPDATE. Si otro worker lo tomó antes, no se actualiza nada y paso al siguiente.
            $taken = Page::whereKey($page->id)
                ->where($notClaimed)
                ->update([
                    'reviews_claimed_at' => $now,
                    'reviews_claimed_by' => Str::limit($workerId, 80, ''),
                ]);
            if (! $taken) {
                continue;
            }

            $page->refresh();
            self::ensureAddress($page);

            // Sin la dirección no busco: "Starbucks, México" traería cualquier sucursal.
            if (! $page->google_address) {
                self::fail($page, 'Falta la dirección oficial del negocio en Google para buscar la sucursal exacta.');
                continue;
            }

            // Cada ciertas horas se hace una revisión completa; las demás son rápidas.
            $fullEveryHours = max(1, (int) config('services.reviews.full_every_hours', 6));
            $needsFull = ! $page->reviews_full_at || $page->reviews_full_at->lt($now->copy()->subHours($fullEveryHours));

            return [
                'pageId' => $page->id,
                'query' => self::query($page),
                'placeId' => $page->googlePlaceId(),
                'cid' => $page->google_cid,
                'address' => $page->google_address,
                'name' => $page->google_title ?: $page->name,
                'mode' => $needsFull ? 'full' : 'quick',
            ];
        }

        return null;
    }

    // Si falló varias veces seguidas, espera más antes de volver a intentar (15, 30, 60 min... hasta 4 horas).
    // Así no le insistimos a Google. Si el negocio pidió "Actualizar ahora", no espera.
    private static function isWaitingAfterErrors(Page $page, $now): bool
    {
        if ($page->reviews_requested_at || $page->reviews_fail_count <= 0 || ! $page->reviews_synced_at) {
            return false;
        }

        $waitMinutes = min(240, self::minInterval() * 2 ** min(4, $page->reviews_fail_count));

        return $page->reviews_synced_at->gt($now->copy()->subMinutes($waitMinutes));
    }

    // Lo que se escribe en el buscador de Maps: nombre y dirección, para caer en el negocio exacto.
    public static function query(Page $page): string
    {
        $name = $page->google_title ?: $page->name;

        if ($page->google_address) {
            return "{$name}, {$page->google_address}";
        }

        return $name;
    }

    // Si no tenemos la dirección, se la pido una vez a Google Places (si hay clave configurada).
    private static function ensureAddress(Page $page): void
    {
        if ($page->google_address || ! GooglePlaces::enabled()) {
            return;
        }

        $placeId = $page->googlePlaceId();
        if (! $placeId) {
            return;
        }

        try {
            $details = GooglePlaces::details($placeId);
            $page->update(['google_address' => $details['address'], 'google_title' => $details['name']]);
        } catch (\Throwable $e) {
            report($e);
        }
    }

    // Busca entre los lugares que regresó el scraper el que es de esta página.
    // Solo acepto la sucursal exacta (mismo place_id, mismo cid o misma dirección). Nunca "el primero que salió",
    // porque en una cadena como Starbucks podría ser otra sucursal y guardaríamos reseñas que no son suyas.
    private static function findPlace(Page $page, array $places): ?array
    {
        $placeId = $page->googlePlaceId();

        if ($placeId) {
            foreach ($places as $place) {
                if (($place['place_id'] ?? null) === $placeId) {
                    return $place;
                }
            }
        }

        if ($page->google_cid) {
            foreach ($places as $place) {
                if ((string) ($place['cid'] ?? '') === (string) $page->google_cid) {
                    return $place;
                }
            }
        }

        foreach ($places as $place) {
            if (self::sameAddress($place['address'] ?? null, $page->google_address)) {
                return $place;
            }
        }

        return null;
    }

    // Guarda lo que encontró el scraper. Solo agrega las reseñas que no teníamos.
    // $places viene en el formato de google-maps-scraper.
    public static function import(Page $page, array $places, string $mode): array
    {
        $place = self::findPlace($page, $places);

        if (! $place) {
            if ($places) {
                self::fail($page, 'Google mostró otra sucursal; no se guardó nada.');
            } else {
                self::fail($page, 'Google no mostró el negocio en esta vuelta.');
            }

            return ['matched' => false, 'added' => 0, 'total' => $page->googleReviews()->count()];
        }

        $isFirstSync = ! $page->reviews_synced_at;

        $allReviews = array_merge($place['user_reviews'] ?? [], $place['user_reviews_extended'] ?? []);
        $rows = collect($allReviews)
            ->map(fn ($review) => self::normalize($review))
            ->filter()
            ->unique('review_id');

        $added = 0;
        DB::transaction(function () use ($page, $rows, $isFirstSync, &$added) {
            $knownIds = GoogleReview::where('page_id', $page->id)
                ->whereIn('review_id', $rows->pluck('review_id'))
                ->pluck('review_id')
                ->flip();

            foreach ($rows as $row) {
                $isApproxDate = $row['approx'];
                unset($row['approx']);

                if (isset($knownIds[$row['review_id']])) {
                    // Ya la teníamos: actualizo sus datos.
                    // Si la fecha es aproximada ("hace 2 semanas"), no la cambio, porque si no
                    // la reseña parecería nueva otra vez en los reportes.
                    $changes = $row;
                    unset($changes['review_id']);
                    if ($isApproxDate) {
                        unset($changes['published_at']);
                    }

                    $query = GoogleReview::where('page_id', $page->id)->where('review_id', $row['review_id']);
                    $query->update($changes);

                    // Pero si no tenía fecha, sí le pongo la aproximada.
                    if ($isApproxDate) {
                        (clone $query)->whereNull('published_at')->update(['published_at' => $row['published_at']]);
                    }
                    continue;
                }

                // En la primera revisión todo es historial, así que no las marco como "Nueva".
                GoogleReview::create([
                    ...$row,
                    'page_id' => $page->id,
                    'first_seen_at' => $isFirstSync ? now()->subDays(3) : now(),
                ]);
                $added++;
            }
        });

        $breakdown = $page->google_rating_breakdown;
        if (is_array($place['reviews_per_rating'] ?? null)) {
            $breakdown = $place['reviews_per_rating'];
        }

        $page->update([
            'google_title' => $place['title'] ?? $page->google_title,
            'google_cid' => isset($place['cid']) ? (string) $place['cid'] : $page->google_cid,
            'google_rating' => isset($place['review_rating']) ? round((float) $place['review_rating'], 1) : $page->google_rating,
            'google_review_count' => isset($place['review_count']) ? (int) $place['review_count'] : $page->google_review_count,
            'google_rating_breakdown' => $breakdown,
            'reviews_synced_at' => now(),
            'reviews_full_at' => $mode === 'full' ? now() : $page->reviews_full_at,
            'reviews_requested_at' => null,
            'reviews_claimed_at' => null,
            'reviews_claimed_by' => null,
            'reviews_fail_count' => 0,
            'reviews_sync_error' => null,
        ]);

        // Guardo una foto del día para ver cómo crecen su calificación y sus reseñas.
        PageReviewSnapshot::record($page);

        // Aprovecho para tomar la foto de portada y el logo de Maps, si todavía no tiene.
        try {
            BusinessImages::fromScraper($page->fresh(), $place);
        } catch (\Throwable $e) {
            report($e);
        }

        return ['matched' => true, 'added' => $added, 'total' => $page->googleReviews()->count()];
    }

    // Dice si dos direcciones son del mismo local.
    // Compara el código postal y el número de la calle (eso distingue una sucursal de otra).
    // Si alguna no tiene código postal, pide que la calle con número sea igual.
    public static function sameAddress(?string $a, ?string $b): bool
    {
        if (! $a || ! $b) {
            return false;
        }

        $streetA = self::street($a);
        $streetB = self::street($b);
        $zipA = self::firstMatch('/\b(\d{5})\b/', $a);
        $zipB = self::firstMatch('/\b(\d{5})\b/', $b);

        if ($zipA && $zipB) {
            $sameNumber = self::firstMatch('/\b(\d{1,5})\b/', $streetA) === self::firstMatch('/\b(\d{1,5})\b/', $streetB);

            return $zipA === $zipB && ($sameNumber || $streetA === $streetB);
        }

        return $streetA !== '' && $streetA === $streetB;
    }

    // Sin acentos, en minúsculas, solo letras y números, con un espacio entre palabras.
    private static function simplify(string $text): string
    {
        $text = strtolower(Str::ascii($text));
        $text = preg_replace('/[^a-z0-9 ]/', ' ', $text);

        return trim(preg_replace('/\s+/', ' ', $text));
    }

    // La calle (lo que va antes de la primera coma) sin palabras como "avenida", "calle", "local"...
    private static function street(string $address): string
    {
        $firstPart = self::simplify(explode(',', $address)[0]);
        $withoutWords = preg_replace(
            '/\b(av|ave|avenida|calle|c|blvd|boulevard|bulevar|carr|carretera|calz|calzada|prol|prolongacion|no|num|numero|local|loc|int|interior|ext|exterior|s n|sn)\b/',
            '',
            $firstPart
        );

        return trim(preg_replace('/\s+/', ' ', $withoutWords));
    }

    private static function firstMatch(string $pattern, string $text): ?string
    {
        if (preg_match($pattern, $text, $matches)) {
            return $matches[1];
        }

        return null;
    }

    // Calcula una fecha aproximada desde el texto de Google, como "hace 3 días", "hace una semana",
    // "2 months ago" o "a year ago". Regresa null si no se entiende.
    public static function fromRelative(string $when): ?Carbon
    {
        $text = mb_strtolower(trim($when));
        if ($text === '') {
            return null;
        }

        if (preg_match('/(un momento|ahora|just now|moment)/u', $text)) {
            return now();
        }

        $units = [
            'segundo' => 'seconds', 'second' => 'seconds',
            'minuto' => 'minutes', 'minute' => 'minutes',
            'hora' => 'hours', 'hour' => 'hours',
            'día' => 'days', 'dia' => 'days', 'day' => 'days',
            'semana' => 'weeks', 'week' => 'weeks',
            'mes' => 'months', 'month' => 'months',
            'año' => 'years', 'ano' => 'years', 'year' => 'years',
        ];

        $pattern = '/(\d+|una?|an?)\s+(segundo|second|minuto|minute|hora|hour|día|dia|day|semana|week|mes|month|año|ano|year)/u';
        if (! preg_match($pattern, $text, $matches)) {
            return null;
        }

        // "un", "una", "a" y "an" cuentan como 1.
        $amount = ctype_digit($matches[1]) ? (int) $matches[1] : 1;

        return now()->sub($units[$matches[2]], $amount);
    }

    // Solo acepto links https.
    private static function safeUrl($url): ?string
    {
        if (is_string($url) && preg_match('~^https://~', $url)) {
            return Str::limit($url, 500, '');
        }

        return null;
    }

    // Convierte una reseña del scraper a columnas. Si no tiene estrellas válidas, regresa null.
    public static function normalize(array $review): ?array
    {
        $rating = (int) round((float) ($review['rating_float'] ?? $review['Rating'] ?? 0));
        $text = trim((string) ($review['text_original'] ?? $review['Description'] ?? ''));
        $author = trim((string) ($review['Name'] ?? ''));
        $when = (string) ($review['When'] ?? '');

        // Si no trae id, armo uno con el autor, la fecha y el texto.
        $id = (string) ($review['review_id'] ?? '');
        if ($id === '') {
            $id = 'h:'.sha1($author.'|'.$when.'|'.$text);
        }

        if ($rating < 1 || $rating > 5) {
            return null;
        }

        $published = null;
        $isApprox = false;
        if (! empty($review['published_at'])) {
            try {
                $published = Carbon::parse($review['published_at']);
            } catch (\Throwable) {
                // fecha inválida: se queda en null
            }
        } elseif (! empty($review['posted_at_unix_micros'])) {
            $published = Carbon::createFromTimestamp(intdiv((int) $review['posted_at_unix_micros'], 1000000));
        } else {
            // La revisión rápida a veces solo trae "hace 2 semanas". Calculo la fecha para poder ordenarla.
            $published = self::fromRelative($when);
            $isApprox = $published !== null;
        }

        $images = [];
        foreach ($review['Images'] ?? [] as $image) {
            $url = self::safeUrl($image);
            if ($url) {
                $images[] = $url;
            }
            if (count($images) === 6) {
                break;
            }
        }

        return [
            'review_id' => Str::limit($id, 191, ''),
            'author' => Str::limit($author, 160, '') ?: null,
            'author_photo' => self::safeUrl($review['ProfilePicture'] ?? null),
            'author_url' => self::safeUrl($review['author_url'] ?? null),
            'rating' => $rating,
            'text' => $text !== '' ? Str::limit($text, 5000) : null,
            'when_text' => Str::limit($when, 60, '') ?: null,
            'published_at' => $published,
            'images' => $images,
            // true si la fecha salió de "hace X" (no es exacta).
            'approx' => $isApprox,
        ];
    }

    public static function fail(Page $page, string $error): void
    {
        $page->update([
            'reviews_claimed_at' => null,
            'reviews_claimed_by' => null,
            'reviews_requested_at' => null,
            // Cuenta como revisado para que espere su turno.
            'reviews_synced_at' => now(),
            'reviews_fail_count' => min(255, $page->reviews_fail_count + 1),
            'reviews_sync_error' => Str::limit($error, 300, ''),
        ]);
    }

    // Link de "Ver todas en Google":
    //   1. Con place_id: la página oficial de reseñas.
    //   2. Solo con cid: la ficha del negocio en Maps.
    //   3. Sin ninguno: una búsqueda en Maps con nombre y dirección.
    public static function reviewsUrl(?string $placeId, ?string $cid = null, ?string $name = null, ?string $address = null): ?string
    {
        $placeId = trim((string) $placeId);
        if ($placeId !== '' && preg_match('/^[A-Za-z0-9_-]{10,300}$/', $placeId)) {
            return 'https://search.google.com/local/reviews?placeid='.rawurlencode($placeId);
        }

        $cid = trim((string) $cid);
        if ($cid !== '' && ctype_digit($cid)) {
            return "https://maps.google.com/?cid={$cid}";
        }

        $search = trim(implode(', ', array_filter([trim((string) $name), trim((string) $address)])));
        if ($search === '') {
            return null;
        }

        return 'https://www.google.com/maps/search/?api=1&query='.rawurlencode($search);
    }

    // "Actualizar ahora": pone el negocio al frente de la fila.
    // Regresa false si se pidió (o se revisó bien) hace menos de 5 minutos.
    public static function request(Page $page): bool
    {
        $limit = now()->subMinutes(self::REFRESH_COOLDOWN_MINUTES);

        if ($page->reviews_requested_at && $page->reviews_requested_at->gt($limit)) {
            return false;
        }
        if ($page->reviews_synced_at && $page->reviews_synced_at->gt($limit) && ! $page->reviews_sync_error) {
            return false;
        }

        $page->update(['reviews_requested_at' => now()]);

        return true;
    }

    private static function status(Page $page): string
    {
        $isSearching = $page->reviews_claimed_at && $page->reviews_claimed_at->gt(now()->subMinutes(self::LEASE_MINUTES));

        if ($isSearching) {
            return 'buscando';
        }
        if ($page->reviews_requested_at) {
            return 'en_cola';
        }
        if ($page->reviews_sync_error) {
            return 'error';
        }

        return 'ok';
    }

    // Todo lo que necesita la pantalla de reseñas: calificación, total, estado y las últimas reseñas.
    // $stars filtra por estrellas (13 = de 1 a 3).
    public static function forPage(Page $page, ?int $stars = null): array
    {
        $query = $page->googleReviews()->orderByDesc('published_at')->orderByDesc('id');
        if ($stars === 13) {
            $query->where('rating', '<=', 3);
        } elseif ($stars) {
            $query->where('rating', $stars);
        }

        $reviews = $query->limit(self::SHOWN)->get()->map->toApi()->values()->all();
        $source = 'scraper';

        // Si el servicio todavía no trae nada, uso las 5 reseñas de Places (guardadas 6 horas).
        $placeId = $page->googlePlaceId();
        if (! $reviews && ! $page->reviews_synced_at && GooglePlaces::enabled() && $placeId) {
            try {
                $details = cache()->remember("places-reviews:$placeId", now()->addHours(6), fn () => GooglePlaces::details($placeId));
                $reviews = $details['reviews'];
                $source = 'places';
                $page->google_rating ??= $details['rating'];
                $page->google_review_count ??= $details['count'];
            } catch (\Throwable $e) {
                report($e);
            }
        }

        // Con qué calificación empezó el negocio.
        $baseline = null;
        if ($page->baseline_at) {
            $baseline = [
                'rating' => $page->baseline_rating !== null ? (float) $page->baseline_rating : null,
                'count' => $page->baseline_review_count,
                'at' => $page->baseline_at->toIso8601String(),
            ];
        }

        // Si no sabemos la dirección, no busco solo por nombre porque podría abrir otro negocio.
        $searchName = $page->google_address ? ($page->google_title ?: $page->name) : null;

        return [
            'rating' => $page->google_rating !== null ? (float) $page->google_rating : null,
            'count' => $page->google_review_count,
            'breakdown' => $page->google_rating_breakdown,
            'title' => $page->google_title,
            'baseline' => $baseline,
            'history' => PageReviewSnapshot::history($page),
            'syncedAt' => $page->reviews_synced_at?->toIso8601String(),
            'status' => self::status($page),
            'error' => $page->reviews_sync_error,
            'source' => $source,
            'saved' => $page->googleReviews()->count(),
            'googleUrl' => self::reviewsUrl($placeId, $page->google_cid, $searchName, $page->google_address),
            'reviews' => $reviews,
        ];
    }
}
