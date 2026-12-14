<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;

// Calificación y número de reseñas de Google de un negocio, una "foto" por día.
// Sirve para mostrarle al negocio cómo va creciendo y comparar meses.
// La primera foto con datos también se guarda en pages.baseline_* como punto de partida.
class PageReviewSnapshot extends Model
{
    public $timestamps = false;
    protected $guarded = [];

    // taken_on se queda como texto "AAAA-MM-DD" (sin cast) para que las comparaciones sean exactas.
    protected $casts = ['breakdown' => 'array'];

    // Guarda los datos de hoy. Si la página no tiene punto de partida, este se vuelve el punto de partida.
    public static function record(Page $page): void
    {
        if ($page->google_rating === null && $page->google_review_count === null) {
            return;
        }

        self::updateOrCreate(
            ['page_id' => $page->id, 'taken_on' => now()->toDateString()],
            [
                'rating' => $page->google_rating,
                'review_count' => $page->google_review_count,
                'breakdown' => $page->google_rating_breakdown,
            ],
        );

        if (! $page->baseline_at) {
            $page->forceFill([
                'baseline_rating' => $page->google_rating,
                'baseline_review_count' => $page->google_review_count,
                'baseline_at' => now(),
            ])->saveQuietly();
        }
    }

    // La última foto hasta esa fecha (incluyéndola), o null si no hay.
    public static function until(Page $page, CarbonInterface $date): ?self
    {
        return self::where('page_id', $page->id)
            ->where('taken_on', '<=', $date->toDateString())
            ->orderByDesc('taken_on')
            ->first();
    }

    // Línea de tiempo: cada día de los últimos 30 y, antes de eso, solo el último dato de cada mes.
    public static function history(Page $page): array
    {
        $snapshots = self::where('page_id', $page->id)->orderBy('taken_on')->get();
        $cutDate = now()->subDays(30)->toDateString();

        $lastOfEachMonth = [];
        $recent = [];
        foreach ($snapshots as $snapshot) {
            if ($snapshot->taken_on < $cutDate) {
                $month = substr($snapshot->taken_on, 0, 7);
                $lastOfEachMonth[$month] = $snapshot; // como van en orden, se queda el último
            } else {
                $recent[] = $snapshot;
            }
        }

        $history = [];
        foreach ([...array_values($lastOfEachMonth), ...$recent] as $snapshot) {
            $history[] = [
                'date' => $snapshot->taken_on,
                'rating' => $snapshot->rating !== null ? (float) $snapshot->rating : null,
                'count' => $snapshot->review_count,
            ];
        }

        return $history;
    }
}
