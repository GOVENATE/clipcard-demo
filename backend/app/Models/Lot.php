<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Lot extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'product' => $this->product,
            'chip' => $this->chip,
            'notes' => $this->notes ?? '',
            'created' => Dates::long($this->created_at),
            'from' => $this->from_n,
            'to' => $this->to_n,
            'templateId' => $this->template_id,
        ];
    }
}
