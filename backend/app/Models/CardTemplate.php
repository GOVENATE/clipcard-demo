<?php

namespace App\Models;

use App\Support\Files;
use Illuminate\Database\Eloquent\Model;

// Diseño para imprimir tarjetas: una imagen de fondo y dónde van el QR y el número de serie.
class CardTemplate extends Model
{
    protected $guarded = [];

    // Peso máximo de la imagen (en KB).
    public const MAX_KB = 25600;

    protected $casts = [
        'qr_x' => 'float',
        'qr_y' => 'float',
        'qr_size' => 'float',
        'label_y' => 'float',
        'label_x' => 'float',
        'label_size' => 'float',
        'qr_mono' => 'boolean',
        'tag_x' => 'float',
        'width_mm' => 'float',
    ];

    // Nombre en el formulario => columna en la tabla.
    const LAYOUT_COLUMNS = [
        'qrX' => 'qr_x',
        'qrY' => 'qr_y',
        'qrSize' => 'qr_size',
        'labelY' => 'label_y',
        'labelColor' => 'label_color',
        'labelX' => 'label_x',
        'labelSize' => 'label_size',
        'labelAlign' => 'label_align',
        'qrBg' => 'qr_bg',
        'qrMono' => 'qr_mono',
        'qrCenter' => 'qr_center',
        'tagText' => 'tag_text',
        'tagX' => 'tag_x',
        'widthMm' => 'width_mm',
    ];

    // Reglas para la posición del QR y del número. Los valores son fracciones de la imagen (de 0 a 1).
    public static function layoutRules(bool $required): array
    {
        $required = $required ? 'required' : 'sometimes';

        return [
            'qrX' => "$required|numeric|min:0|max:1",
            'qrY' => "$required|numeric|min:0|max:1",
            'qrSize' => "$required|numeric|min:0.05|max:1",
            'labelY' => 'nullable|numeric|min:0|max:1',
            'labelX' => 'sometimes|numeric|min:0|max:1',
            'labelSize' => 'sometimes|numeric|min:0.01|max:0.2',
            'labelAlign' => 'sometimes|in:left,center,right',
            'labelColor' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'qrBg' => ['sometimes', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            // Para placas de láser: QR solo en negro, palabra al centro, texto junto al ID y ancho real en mm.
            'qrMono' => 'sometimes|boolean',
            'qrCenter' => 'nullable|string|max:12',
            'tagText' => 'nullable|string|max:30',
            'tagX' => 'sometimes|numeric|min:0|max:1',
            'widthMm' => 'nullable|numeric|min:10|max:300',
        ];
    }

    // Pasa los datos del formulario a columnas (solo los que llegaron).
    public static function fromLayout(array $data): array
    {
        $columns = [];
        foreach (self::LAYOUT_COLUMNS as $field => $column) {
            if (array_key_exists($field, $data)) {
                $columns[$column] = $data[$field];
            }
        }

        // Los colores siempre en mayúsculas.
        foreach (['label_color', 'qr_bg'] as $column) {
            if (isset($columns[$column])) {
                $columns[$column] = strtoupper($columns[$column]);
            }
        }

        return $columns;
    }

    // Guarda la imagen y regresa los datos para crear la plantilla.
    public static function storeImage(string $path, string $extension): array
    {
        [$width, $height] = getimagesize($path);
        $name = 'templates/'.bin2hex(random_bytes(8)).'.'.$extension;
        Files::disk()->put($name, file_get_contents($path));

        return ['image_path' => $name, 'width' => $width, 'height' => $height];
    }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'width' => $this->width,
            'height' => $this->height,
            'qrX' => $this->qr_x,
            'qrY' => $this->qr_y,
            'qrSize' => $this->qr_size,
            'qrBg' => $this->qr_bg,
            'labelY' => $this->label_y,
            'labelX' => $this->label_x,
            'labelSize' => $this->label_size,
            'labelAlign' => $this->label_align,
            'labelColor' => $this->label_color,
            'qrMono' => (bool) $this->qr_mono,
            'qrCenter' => $this->qr_center,
            'tagText' => $this->tag_text,
            'tagX' => $this->tag_x,
            'widthMm' => $this->width_mm,
            'lots' => Lot::where('template_id', $this->id)->count(),
            'created' => Dates::long($this->created_at),
        ];
    }
}
