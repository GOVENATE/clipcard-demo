<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Platillo o bebida del menú digital.
class MenuItem extends Model
{
    protected $guarded = [];
    protected $casts = ['tags' => 'array', 'available' => 'boolean', 'featured' => 'boolean', 'price' => 'float'];

    // Etiquetas predefinidas (clave => texto). Además, el negocio puede crear las suyas: se guardan tal cual, como texto.
    const TAGS = [
        'recomendado' => 'Recomendado', 'mas_pedido' => 'Más pedido', 'nuevo' => 'Nuevo', 'especialidad' => 'Especialidad de la casa',
        'de_temporada' => 'De temporada', 'casero' => 'Hecho en casa',
        'vegano' => 'Vegano', 'vegetariano' => 'Vegetariano', 'sin_gluten' => 'Sin gluten', 'sin_lactosa' => 'Sin lactosa',
        'sin_azucar' => 'Sin azúcar', 'saludable' => 'Saludable',
        'picante' => 'Picante', 'para_compartir' => 'Para compartir', 'para_ninos' => 'Para niños', 'con_alcohol' => 'Con alcohol',
    ];
    const MAX_TAGS = 8;
    // Etiqueta propia: letras, números y signos comunes; sin <, >, llaves ni enlaces.
    const CUSTOM_TAG = '/^[\p{L}\p{N}][\p{L}\p{N}_ .,\'&+\-()¡!¿?%#°]{0,29}$/u';

    // Texto de una etiqueta: la predefinida por su nombre bonito; la propia, tal cual.
    public static function tagLabel(string $tag): string
    {
        return self::TAGS[$tag] ?? $tag;
    }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'price' => $this->price,
            'priceNote' => $this->price_note,
            'image' => $this->image,
            'tags' => $this->tags ?? [],
            'available' => $this->available,
            'featured' => $this->featured,
        ];
    }
}
