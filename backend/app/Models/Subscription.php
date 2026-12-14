<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Subscription extends Model
{
    protected $guarded = [];
    protected $casts = ['start_at' => 'date', 'renewal_at' => 'date', 'annual' => 'boolean', 'cancel_requested_at' => 'datetime'];

    public function toApi(): array
    {
        return [
            'accountId' => $this->account_id,
            'plan' => $this->plan,
            'status' => $this->status,
            'start' => Dates::short($this->start_at),
            'renewal' => Dates::short($this->renewal_at),
            'cancelReason' => $this->cancel_reason,
            'cancelComment' => $this->cancel_comment,
        ];
    }
}
