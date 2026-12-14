<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Bono ganado por un vendedor en un mes (una vez por escalón). Se paga junto con sus comisiones.
class Bonus extends Model
{
    protected $guarded = [];
    protected $casts = ['earned_at' => 'datetime', 'amount' => 'integer', 'cards' => 'integer'];
}
