<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

// Mini web de prueba que un negocio arma desde los anuncios (/prueba).
// No es una página real ni tiene tarjetas. Guarda los datos con el mismo formato del editor,
// para poder convertirla en página real si el negocio contrata.
class DemoPage extends Model
{
    protected $guarded = [];

    protected $casts = [
        'data' => 'array',
        'utm' => 'array',
        'expires_at' => 'datetime',
    ];

    // Días que el link sigue funcionando.
    const DAYS = 14;

    public static function newToken(): string
    {
        return Str::random(20);
    }

    public static function valid(string $token): ?self
    {
        return self::where('token', $token)->where('expires_at', '>', now())->first();
    }

    public function url(): string
    {
        return config('clipcard.app_url').'/prueba/'.$this->token;
    }

    // Lo mismo que ve el público en una mini web real, más ejemplos de menú, promociones,
    // ruleta y lealtad, para que el negocio vea todo lo que tendría.
    public function toPublicApi(): array
    {
        $page = new Page(Page::fromInput($this->data));

        $isLogo = in_array($this->data['logoSource'] ?? null, ['website', 'maps'], true);

        $exampleSlices = [
            ['label' => '10% de descuento', 'color' => '#F97316', 'empty' => false],
            ['label' => 'Sigue participando', 'color' => '#94A3B8', 'empty' => true],
            ['label' => 'Postre gratis', 'color' => '#22C55E', 'empty' => false],
            ['label' => 'Sigue participando', 'color' => '#64748B', 'empty' => true],
            ['label' => '2x1', 'color' => '#3B82F6', 'empty' => false],
            ['label' => 'Sigue participando', 'color' => '#94A3B8', 'empty' => true],
        ];

        return [
            ...$page->toPublicApi(),
            'photo' => $this->data['logoUrl'] ?? null,
            'photoFit' => $isLogo ? 'contain' : 'cover',
            'cover' => $this->data['coverUrl'] ?? null,
            'menu' => ['url' => null, 'digital' => true],
            'promos' => [
                ['title' => '2x1 los martes', 'text' => 'Ejemplo: así se ven tus promociones.', 'until' => null, 'image' => null, 'itemId' => null],
                ['title' => '10% en tu primera visita', 'text' => 'Ejemplo de promoción.', 'until' => null, 'image' => null, 'itemId' => null],
            ],
            'loyalty' => ['goal' => 8, 'reward' => 'un producto gratis'],
            'roulette' => [
                'title' => '¡Gira y gana!',
                'frequency' => 'day',
                'slices' => $exampleSlices,
            ],
            'channel' => null,
            'community' => null,
        ];
    }

    public function toApi(): array
    {
        return [
            'token' => $this->token,
            'url' => $this->url(),
            'expiresAt' => $this->expires_at->toDateString(),
            'page' => $this->toPublicApi(),
        ];
    }
}
