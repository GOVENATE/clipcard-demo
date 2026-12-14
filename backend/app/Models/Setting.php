<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Ajustes del sistema que el admin cambia desde el panel (p. ej. la comisión por tarjeta).
class Setting extends Model
{
    protected $table = 'app_settings';
    protected $primaryKey = 'key';
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];

    public static function get(string $key, mixed $default = null): mixed
    {
        $v = self::find($key)?->value;
        return $v === null ? $default : $v;
    }

    public static function put(string $key, mixed $value): void
    {
        self::updateOrCreate(['key' => $key], ['value' => (string) $value]);
    }
}
