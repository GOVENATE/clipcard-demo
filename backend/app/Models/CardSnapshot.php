<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Copia de la configuración de una tarjeta antes de borrarla: permite restaurarla.
class CardSnapshot extends Model
{
    protected $guarded = [];
    protected $casts = ['data' => 'array', 'restored_at' => 'datetime'];

    // Lo que se guarda y se puede restaurar. La clave de activación no: un borrado total la cambia a propósito.
    const COLUMNS = ['account_id', 'name', 'business', 'category', 'page_id', 'destination', 'destination_url', 'place_id',
        'wifi_network_id', 'wifi_ssid', 'wifi_password', 'plan', 'locked_destination', 'assigned_vendor_id', 'status', 'activated_at'];

    public static function take(Card $card, string $reason, ?int $userId): self
    {
        // Uso los valores crudos de la base (la clave del WiFi se queda cifrada).
        $data = [];
        foreach (self::COLUMNS as $column) {
            $data[$column] = $card->getRawOriginal($column);
        }

        return self::create([
            'card_id' => $card->id,
            'data' => $data,
            'reason' => $reason,
            'user_id' => $userId,
        ]);
    }

    public static function latestFor(string $cardId): ?self
    {
        return self::where('card_id', $cardId)->whereNull('restored_at')->latest('id')->first();
    }
}
