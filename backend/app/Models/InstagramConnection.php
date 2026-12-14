<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Instagram conectado a una mini web con la API oficial de Meta (token del negocio, cifrado).
class InstagramConnection extends Model
{
    protected $guarded = [];
    protected $hidden = ['access_token'];
    protected $casts = ['access_token' => 'encrypted', 'token_expires_at' => 'datetime', 'synced_at' => 'datetime'];
}
