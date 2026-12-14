<?php

namespace App\Services;

use App\Models\Card;
use App\Models\Dates;
use App\Models\Feedback;
use App\Models\GoogleReview;
use App\Models\Page;

// Junta las opiniones de un negocio en una sola lista. Cada una tiene un "kind":
//   google       -> reseña de Google (viaClip = true si vino de alguien que usó la tarjeta)
//   recovered    -> encuesta de 1 a 3 estrellas que se quedó privada
//   clip_public  -> encuesta de 1 a 3 estrellas que el cliente sí llevó a Google
//   private_good -> encuesta de 4 o 5 estrellas cuando no hay Google conectado
// Las de 4 o 5 estrellas que sí fueron a Google no salen como encuesta: si encuentro su reseña real,
// marco esa reseña con viaClip. Si no la encuentro, solo cuentan en el resumen.
class Opinions
{
    // Horas máximas entre la encuesta y la reseña en Google para decir que son la misma.
    const MATCH_HOURS = 48;

    const FILTERS = ['all', 'google', 'recovered', '5', '4', 'low'];

    public static function feed(Page $page, string $filter = 'all'): array
    {
        $google = ReviewSync::forPage($page);
        $feedback = Feedback::where('page_id', $page->id)->orderBy('created_at')->get();
        $reviews = GoogleReview::where('page_id', $page->id)->orderBy('published_at')->get();

        // Busco la reseña de Google de cada encuesta buena que se fue a Google:
        // mismas estrellas y publicada dentro de las siguientes 48 horas.
        $viaClip = [];
        $matched = 0;
        foreach ($feedback->where('to_google', true)->where('rating', '>=', 4) as $survey) {
            $from = $survey->created_at->copy()->subMinutes(5);
            $until = $survey->created_at->copy()->addHours(self::MATCH_HOURS);

            foreach ($reviews as $review) {
                if (isset($viaClip[$review->id]) || $review->rating !== $survey->rating || ! $review->published_at) {
                    continue;
                }
                if ($review->published_at->gte($from) && $review->published_at->lte($until)) {
                    $viaClip[$review->id] = true;
                    $matched++;
                    break;
                }
            }
        }

        // Muestro el ID impreso en la tarjeta (por ejemplo U7GNES), no el id interno.
        $usedCardIds = $feedback->pluck('card_id')->filter()->unique();
        $publicIds = Card::whereIn('id', $usedCardIds)->pluck('public_id', 'id');

        $items = [];
        if ($reviews->isNotEmpty()) {
            foreach ($reviews as $review) {
                $items[] = [
                    'kind' => 'google',
                    'viaClip' => isset($viaClip[$review->id]),
                    'sort' => $review->published_at?->timestamp ?? 0,
                    ...$review->toApi(),
                ];
            }
        } else {
            // Si todavía no hay reseñas guardadas, uso las que da Google Places.
            foreach ($google['reviews'] as $review) {
                $items[] = [
                    'kind' => 'google',
                    'viaClip' => false,
                    'sort' => $review['publishedAt'] ? strtotime($review['publishedAt']) : 0,
                    ...$review,
                ];
            }
        }

        foreach ($feedback as $survey) {
            if ($survey->rating <= 3) {
                $kind = $survey->to_google ? 'clip_public' : 'recovered';
            } elseif (! $survey->to_google) {
                $kind = 'private_good';
            } else {
                continue; // buena y fue a Google: ya se ve como reseña
            }

            $card = null;
            if ($survey->card_id) {
                $card = $publicIds[$survey->card_id] ?? $survey->card_id;
            }

            $items[] = [
                'kind' => $kind,
                'viaClip' => false,
                'sort' => $survey->created_at->timestamp,
                'id' => 'f'.$survey->id,
                'rating' => $survey->rating,
                'text' => $survey->comment,
                'contact' => $survey->contact,
                'card' => $card,
                'when' => Dates::short($survey->created_at),
                'publishedAt' => $survey->created_at->toIso8601String(),
                'isNew' => $survey->created_at->gt(now()->subHours(48)),
                'author' => null,
                'authorPhoto' => null,
                'images' => [],
            ];
        }

        // Filtro, ordeno de la más nueva a la más vieja y dejo máximo 150.
        $filtered = collect($items)
            ->filter(fn ($item) => self::matchesFilter($item, $filter))
            ->sortByDesc('sort')
            ->take(150);

        $result = [];
        foreach ($filtered as $item) {
            unset($item['sort']);
            $result[] = $item;
        }

        unset($google['reviews']);

        return [
            'google' => $google,
            'clip' => [
                'recovered' => $feedback->where('rating', '<=', 3)->where('to_google', false)->count(),
                'sentToGoogle' => $feedback->where('to_google', true)->where('rating', '>=', 4)->count(),
                'matched' => $matched,
                'total' => $feedback->count(),
                'privateAverage' => $feedback->count() ? round($feedback->avg('rating'), 1) : null,
            ],
            'items' => $result,
        ];
    }

    private static function matchesFilter(array $item, string $filter): bool
    {
        if ($filter === 'google') {
            return $item['kind'] === 'google';
        }
        if ($filter === 'recovered') {
            return $item['kind'] === 'recovered';
        }
        if ($filter === '5' || $filter === '4') {
            return $item['rating'] === (int) $filter;
        }
        if ($filter === 'low') {
            return $item['rating'] <= 3;
        }

        return true;
    }
}
