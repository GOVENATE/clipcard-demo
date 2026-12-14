<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Seguidores de Instagram de una mini web por día (total y nuevos).
class InstagramDaily extends Model
{
    protected $table = 'instagram_daily';
    public $timestamps = false;
    protected $guarded = [];
    protected $casts = ['date' => 'date'];
}
