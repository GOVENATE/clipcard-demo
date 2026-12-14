<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DeviceNotification extends Model
{
    protected $fillable = ['device', 'package', 'app_name', 'title', 'text', 'posted_at', 'dedupe_key'];
    protected $casts = ['posted_at' => 'datetime'];

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'device' => $this->device,
            'package' => $this->package,
            'appName' => $this->app_name,
            'title' => $this->title,
            'text' => $this->text,
            'postedAt' => $this->posted_at?->toIso8601String(),
        ];
    }
}
