<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Categoría del menú digital (Bebidas, Alimentos, Postres…), editable por el negocio.
class MenuCategory extends Model
{
    protected $guarded = [];
    protected $casts = ['visible' => 'boolean'];

    public function items(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(MenuItem::class, 'category_id')->orderBy('position')->orderBy('id');
    }
}
