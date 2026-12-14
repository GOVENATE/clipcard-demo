<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Pedido hecho desde la landing (pago en línea). Se crea en estado pending_payment antes de ir a la pasarela.
class ShopOrder extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];
    protected $casts = ['items' => 'array', 'design' => 'array', 'contact' => 'array', 'personalized' => 'boolean'];

    public static function newId(): string
    {
        do {
            $id = 'SO-'.random_int(100000, 999999);
        } while (static::find($id));

        return $id;
    }
}
