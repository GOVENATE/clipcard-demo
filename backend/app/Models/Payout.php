<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Pago hecho a un vendedor: junta sus comisiones pendientes de ese momento.
class Payout extends Model
{
    protected $guarded = [];
    protected $casts = ['paid_at' => 'datetime', 'amount' => 'integer', 'cards' => 'integer'];
}
