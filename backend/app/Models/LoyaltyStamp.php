<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

// Sellos de un cliente (identificado por su teléfono) en el programa de lealtad de una mini página.
class LoyaltyStamp extends Model
{
    protected $guarded = [];

    protected $casts = [
        'last_stamp_at' => 'datetime',
        'joined_at' => 'datetime',
    ];

    // Al canjear: el nombre del nivel al que subió. No se guarda en la base de datos.
    public ?string $levelUp = null;

    // Deja solo los últimos 10 dígitos del teléfono.
    public static function normalize(string $phone): string
    {
        return substr(preg_replace('/\D/', '', $phone), -10);
    }

    // Código de 12 letras y números de su tarjeta digital (va en el link y en el QR que escanea el negocio).
    // Se crea la primera vez que se necesita.
    public function ensureToken(): string
    {
        if ($this->token) {
            return $this->token;
        }

        do {
            $token = strtoupper(Str::random(12));
        } while (! ctype_alnum($token) || self::where('token', $token)->exists());

        $this->update(['token' => $token]);

        return $this->token;
    }

    public function page()
    {
        return $this->belongsTo(Page::class);
    }
}
