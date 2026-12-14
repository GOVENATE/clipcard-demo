<?php

namespace App\Models;

use Carbon\CarbonInterface;

class Dates
{
    public static function short(?CarbonInterface $d): ?string
    {
        return $d?->copy()->locale('es')->translatedFormat('j M Y');
    }

    public static function long(?CarbonInterface $d): ?string
    {
        return $d?->copy()->locale('es')->translatedFormat('j F Y');
    }
}
