<?php

namespace App\Services;

use App\Models\Card;
use App\Models\Feedback;
use App\Models\GoogleReview;
use App\Models\Page;
use App\Models\PageClick;
use App\Models\PageReviewSnapshot;
use Carbon\Carbon;

// Estadísticas de una mini web: clics por botón y el reporte del mes para descargar.
class PageStats
{
    // Clics de los últimos 7 días (week) o 30 días (month), contando hoy.
    public static function clicks(Page $page, string $range): array
    {
        $to = now();
        $days = $range === 'month' ? 29 : 6;
        $from = $to->copy()->subDays($days);

        return ['range' => $range, ...PageClick::summary([$page->id], $from, $to)];
    }

    // Promedio de calificaciones de Google, pesado por cuántas reseñas tiene cada negocio.
    // Así un negocio con 200 reseñas cuenta más que uno con 3.
    private static function weightedRating($pages, string $ratingColumn, string $countColumn): ?float
    {
        $sum = 0;
        $weight = 0;

        foreach ($pages as $page) {
            if ($page->$ratingColumn === null) {
                continue;
            }
            $reviews = max(1, (int) $page->$countColumn);
            $sum += (float) $page->$ratingColumn * $reviews;
            $weight += $reviews;
        }

        if ($weight === 0) {
            return null;
        }

        return round($sum / $weight, 1);
    }

    // Totales entre dos fechas para varias tarjetas y páginas: escaneos, clics, encuestas y reseñas.
    // Si $from es null, cuenta todo lo que pasó antes de $to.
    // Lo usan los reportes por correo.
    public static function period(array $cardIds, array $pageIds, ?Carbon $from, Carbon $to): array
    {
        $inRange = function ($query, string $column) use ($from, $to) {
            if ($from) {
                return $query->whereBetween($column, [$from, $to]);
            }

            return $query->where($column, '<=', $to);
        };

        $feedback = $inRange(Feedback::whereIn('page_id', $pageIds), 'created_at')->get(['rating', 'to_google']);
        $pages = Page::whereIn('id', $pageIds)->get(['google_rating', 'google_review_count']);

        $googleCount = 0;
        foreach ($pages as $page) {
            $googleCount += (int) $page->google_review_count;
        }

        // Reseñas nuevas en Google. Si una no tiene fecha de publicación, uso cuándo la vimos por primera vez.
        $googleNew = GoogleReview::whereIn('page_id', $pageIds)
            ->where(function ($query) use ($inRange) {
                $query->where(fn ($q) => $inRange($q, 'published_at'))
                    ->orWhere(fn ($q) => $inRange($q->whereNull('published_at'), 'first_seen_at'));
            })
            ->count();

        return [
            'scans' => $inRange(Card::ownerScans($cardIds), 'scans.created_at')->count(),
            'clicks' => $inRange(PageClick::owned($pageIds), 'k.created_at')->count(),
            'surveys' => $feedback->count(),
            'average' => $feedback->count() ? round($feedback->avg('rating'), 1) : null,
            'toGoogle' => $feedback->where('to_google', true)->count(),
            'saved' => $feedback->where('rating', '<=', 3)->where('to_google', false)->count(),
            'googleNew' => $googleNew,
            'googleRating' => self::weightedRating($pages, 'google_rating', 'google_review_count'),
            'googleCount' => $googleCount,
        ];
    }

    // Cómo estaban esos negocios en Google cuando empezaron con ClipCard.
    public static function baseline(array $pageIds): array
    {
        $pages = Page::whereIn('id', $pageIds)
            ->whereNotNull('baseline_at')
            ->get(['baseline_rating', 'baseline_review_count']);

        $googleCount = 0;
        foreach ($pages as $page) {
            $googleCount += (int) $page->baseline_review_count;
        }

        return [
            'googleCount' => $googleCount,
            'googleRating' => self::weightedRating($pages, 'baseline_rating', 'baseline_review_count'),
        ];
    }

    // Todo lo del mes (formato YYYY-MM) y algunos números del mes anterior para comparar.
    public static function month(Page $page, string $month): array
    {
        $from = Carbon::createFromFormat('Y-m-d', $month.'-01')->startOfDay();
        $to = $from->copy()->endOfMonth();
        $prevFrom = $from->copy()->subMonthNoOverflow()->startOfMonth();
        $prevTo = $prevFrom->copy()->endOfMonth();
        $cardIds = Card::where('page_id', $page->id)->pluck('id')->all();

        // Escaneos
        $scans = Card::ownerScans($cardIds)
            ->whereBetween('scans.created_at', [$from, $to])
            ->get(['scans.created_at', 'scans.src', 'scans.card_id']);
        $prevScans = Card::ownerScans($cardIds)->whereBetween('scans.created_at', [$prevFrom, $prevTo])->count();

        // Clics
        $clicks = PageClick::owned([$page->id])
            ->whereBetween('k.created_at', [$from, $to])
            ->orderBy('k.created_at')
            ->get(['k.target', 'k.created_at', 'k.card_id']);
        $prevClicks = PageClick::owned([$page->id])->whereBetween('k.created_at', [$prevFrom, $prevTo])->count();

        // Un renglón por cada día del mes.
        $daily = [];
        for ($day = $from->copy(); $day->lte($to); $day->addDay()) {
            $date = $day->toDateString();
            $daily[$date] = ['date' => $date, 'scans' => 0, 'clicks' => 0];
        }

        $byHour = array_fill(0, 24, 0);
        foreach ($scans as $scan) {
            $createdAt = Carbon::parse($scan->created_at);
            $date = $createdAt->toDateString();
            if (isset($daily[$date])) {
                $daily[$date]['scans']++;
            }
            $byHour[(int) $createdAt->format('G')]++;
        }

        foreach ($clicks as $click) {
            $date = Carbon::parse($click->created_at)->toDateString();
            if (isset($daily[$date])) {
                $daily[$date]['clicks']++;
            }
        }

        // Encuestas
        $feedback = Feedback::where('page_id', $page->id)
            ->whereBetween('created_at', [$from, $to])
            ->orderBy('created_at')
            ->get();
        $prevFeedback = Feedback::where('page_id', $page->id)->whereBetween('created_at', [$prevFrom, $prevTo])->count();

        // Reseñas de Google del mes
        $googleReviews = GoogleReview::where('page_id', $page->id)
            ->where(function ($query) use ($from, $to) {
                $query->whereBetween('published_at', [$from, $to])
                    ->orWhere(function ($q) use ($from, $to) {
                        $q->whereNull('published_at')->whereBetween('first_seen_at', [$from, $to]);
                    });
            })
            ->orderBy('published_at')
            ->get();

        // Calificación de Google al cierre del mes (si ya terminó y hay foto guardada) y al cierre del mes anterior.
        // Si es el mes en curso, uso lo de hoy.
        $endSnapshot = $to->isPast() ? PageReviewSnapshot::until($page, $to) : null;
        $prevSnapshot = PageReviewSnapshot::until($page, $prevTo);

        if ($endSnapshot) {
            $googleRating = $endSnapshot->rating !== null ? (float) $endSnapshot->rating : null;
            $googleCount = $endSnapshot->review_count;
        } else {
            $googleRating = $page->google_rating !== null ? (float) $page->google_rating : null;
            $googleCount = $page->google_review_count;
        }

        // Para mostrar el ID impreso de la tarjeta en las tablas.
        $publicIds = Card::whereIn('id', $cardIds)->pluck('public_id', 'id');
        $cardName = function ($cardId) use ($publicIds) {
            if (! $cardId) {
                return null;
            }

            return $publicIds[$cardId] ?? $cardId;
        };

        // Clics por botón, de más a menos.
        $targets = [];
        foreach ($clicks->groupBy('target') as $target => $group) {
            $targets[] = ['target' => $target, 'label' => PageClick::label($target), 'count' => $group->count()];
        }
        usort($targets, fn ($a, $b) => $b['count'] <=> $a['count']);

        $byStars = [];
        for ($stars = 1; $stars <= 5; $stars++) {
            $byStars[$stars] = $feedback->where('rating', $stars)->count();
        }

        // Detalle para las tablas del PDF y el Excel.
        $scanRows = [];
        foreach ($scans as $scan) {
            $scanRows[] = [
                'date' => Carbon::parse($scan->created_at)->toDateTimeString(),
                'card' => $cardName($scan->card_id),
                'src' => $scan->src === 'nfc' ? 'NFC' : 'QR',
            ];
        }

        $clickRows = [];
        foreach ($clicks as $click) {
            $clickRows[] = [
                'date' => Carbon::parse($click->created_at)->toDateTimeString(),
                'card' => $cardName($click->card_id),
                'target' => PageClick::label($click->target),
            ];
        }

        $surveyRows = [];
        foreach ($feedback as $survey) {
            if ($survey->to_google) {
                $result = 'Fue a Google';
            } elseif ($survey->rating <= 3) {
                $result = 'Salvada (privada)';
            } else {
                $result = 'Buena (privada)';
            }

            $surveyRows[] = [
                'date' => $survey->created_at->toDateTimeString(),
                'card' => $cardName($survey->card_id),
                'rating' => $survey->rating,
                'comment' => $survey->comment,
                'contact' => $survey->contact,
                'result' => $result,
            ];
        }

        $reviewRows = [];
        foreach ($googleReviews as $review) {
            $reviewRows[] = [
                'date' => ($review->published_at ?? $review->first_seen_at)?->toDateString(),
                'author' => $review->author,
                'rating' => $review->rating,
                'text' => $review->text,
            ];
        }

        return [
            'page' => [
                'id' => $page->id,
                'name' => $page->name,
                'category' => $page->category,
                'address' => $page->google_address,
            ],
            'month' => $month,
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'generated' => now()->toIso8601String(),
            'totals' => [
                'scans' => $scans->count(),
                'scansPrev' => $prevScans,
                'nfc' => $scans->where('src', 'nfc')->count(),
                'qr' => $scans->where('src', '!=', 'nfc')->count(),
                'clicks' => $clicks->count(),
                'clicksPrev' => $prevClicks,
                'surveys' => $feedback->count(),
                'surveysPrev' => $prevFeedback,
                'average' => $feedback->count() ? round($feedback->avg('rating'), 1) : null,
                // "Salvadas": de 1 a 3 estrellas que se quedaron privadas en vez de ir a Google.
                'saved' => $feedback->where('rating', '<=', 3)->where('to_google', false)->count(),
                'toGoogle' => $feedback->where('to_google', true)->count(),
                'googleNew' => $googleReviews->count(),
                'googleRating' => $googleRating,
                'googleCount' => $googleCount,
                // Mes anterior (null si todavía no guardábamos historial).
                'googleRatingPrev' => $prevSnapshot && $prevSnapshot->rating !== null ? (float) $prevSnapshot->rating : null,
                'googleCountPrev' => $prevSnapshot?->review_count,
                // Cómo empezó el negocio.
                'googleBaseRating' => $page->baseline_rating !== null ? (float) $page->baseline_rating : null,
                'googleBaseCount' => $page->baseline_review_count,
                'googleBaseAt' => $page->baseline_at?->toDateString(),
            ],
            'daily' => array_values($daily),
            'byHour' => $byHour,
            'targets' => $targets,
            'byStars' => $byStars,
            'scans' => $scanRows,
            'clicks' => $clickRows,
            'surveys' => $surveyRows,
            'googleReviews' => $reviewRows,
        ];
    }
}
