<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];
    protected $casts = ['shipping' => 'array'];

    public function cardIds(): array
    {
        return Card::where('order_id', $this->id)->orderBy('id')->pluck('id')->all();
    }

    public function toApi(): array
    {
        return [
            'id' => '#'.$this->id,
            'accountId' => $this->account_id,
            'product' => $this->product,
            'qty' => $this->qty,
            'plan' => $this->plan,
            'status' => $this->status,
            'date' => Dates::short($this->created_at),
            'tracking' => $this->tracking,
            'cards' => $this->cardIds(),
        ];
    }
}
