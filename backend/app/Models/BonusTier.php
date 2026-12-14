<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Incentivo del mes: al llegar a `cards` ventas cobradas, el vendedor gana `amount` pesos extra.
class BonusTier extends Model
{
    protected $guarded = [];
    protected $casts = ['cards' => 'integer', 'amount' => 'integer'];
}
