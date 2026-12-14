<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Una venta en campo: la tarjeta que activó un vendedor y lo que cobró al negocio (efectivo o transferencia).
class Sale extends Model
{
    protected $guarded = [];
    protected $casts = ['received_at' => 'datetime', 'deposited_at' => 'datetime', 'price' => 'integer'];
}
