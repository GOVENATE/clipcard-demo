<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Comisión de un vendedor por una tarjeta que el cliente ya vinculó a su cuenta.
class Commission extends Model
{
    protected $guarded = [];
    protected $casts = ['earned_at' => 'datetime', 'amount' => 'integer'];
}
