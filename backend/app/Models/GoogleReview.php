<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Una reseña de Google de un negocio, guardada por el servicio "reviews" (una sola vez por `review_id`).
class GoogleReview extends Model
{
    protected $guarded = [];

    protected $casts = ['images' => 'array', 'published_at' => 'datetime', 'first_seen_at' => 'datetime'];

    public function toApi(): array
    {
        return [
            'id' => $this->review_id, 'author' => $this->author, 'authorPhoto' => $this->author_photo, 'authorUrl' => $this->author_url,
            'rating' => $this->rating, 'text' => $this->text, 'when' => $this->when_text,
            'publishedAt' => $this->published_at?->toIso8601String(), 'images' => $this->images ?? [],
            // "Nueva": llegó en las últimas 48 h.
            'isNew' => (bool) $this->first_seen_at?->gt(now()->subHours(48)),
        ];
    }
}
