<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Respuesta de la encuesta "¿Cómo estuvo tu servicio?" de la mini página.
class Feedback extends Model
{
    protected $table = 'feedback';
    public $timestamps = false;
    protected $guarded = [];
    protected $casts = ['created_at' => 'datetime', 'to_google' => 'boolean', 'rating' => 'integer'];

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'pageId' => $this->page_id,
            'card' => $this->card_id,
            'rating' => $this->rating,
            'comment' => $this->comment,
            'contact' => $this->contact,
            'toGoogle' => $this->to_google,
            'date' => Dates::short($this->created_at),
        ];
    }

    // Opiniones de varias páginas con su resumen: total, promedio y cuántas hay de cada estrella.
    public static function report(array $pageIds): array
    {
        $all = self::whereIn('page_id', $pageIds)->orderByDesc('id')->get();

        $byStars = [];
        for ($stars = 1; $stars <= 5; $stars++) {
            $byStars[$stars] = $all->where('rating', $stars)->count();
        }

        // Solo mando las 200 más nuevas.
        $items = [];
        foreach ($all->take(200) as $feedback) {
            $items[] = $feedback->toApi();
        }

        return [
            'total' => $all->count(),
            'average' => $all->count() ? round($all->avg('rating'), 1) : null,
            'toGoogle' => $all->where('to_google', true)->count(),
            'byStars' => $byStars,
            'items' => $items,
        ];
    }
}
