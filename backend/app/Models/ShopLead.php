<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Interesado capturado en la landing (p. ej. plan Business) o en la MiniWeb de prueba de los anuncios (source = demo-miniweb).
class ShopLead extends Model
{
    protected $guarded = [];
    protected $casts = ['metadata' => 'array'];

    const STATUSES = ['nuevo', 'contactado', 'piloto', 'cliente', 'descartado'];
    const INTERESTS = ['piloto' => 'Prueba piloto gratis', 'llamada' => 'Que me llamen', 'precios' => 'Conocer precios'];

    public function demoPage(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(DemoPage::class);
    }

    public function toApi(): array
    {
        $demo = $this->demoPage;

        $demoData = null;
        if ($demo) {
            $demoData = [
                'url' => $demo->url(),
                'views' => $demo->views,
                'expired' => $demo->expires_at->isPast(),
                'category' => $demo->data['category'] ?? null,
                'address' => $demo->data['address'] ?? null,
                'rating' => $demo->data['rating'] ?? null,
                'reviews' => $demo->data['reviews'] ?? null,
            ];
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'business' => $this->business,
            'source' => $this->source,
            'interest' => $this->interest,
            'interestLabel' => self::INTERESTS[$this->interest] ?? null,
            'status' => $this->status ?? 'nuevo',
            'notes' => $this->notes,
            'accountId' => $this->account_id,
            // Los datos de la campaña vienen de la mini web de prueba o, si no hay, de lo que se guardó con el interesado.
            'utm' => $demo?->utm ?? ($this->metadata['utm'] ?? null),
            'channel' => $demo?->source ?? ($this->metadata['utm']['utm_source'] ?? null),
            'demo' => $demoData,
            'metadata' => $this->metadata,
            'date' => $this->created_at?->toIso8601String(),
        ];
    }
}
