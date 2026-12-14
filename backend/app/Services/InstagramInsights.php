<?php

namespace App\Services;

use App\Models\InstagramConnection;
use App\Models\Page;

// Estadísticas de Instagram del negocio.
// En esta demo no se conecta con Instagram: todo regresa vacío.
class InstagramInsights
{
    const SCOPES = 'instagram_business_basic,instagram_business_manage_insights';

    public static function enabled(): bool
    {
        return false;
    }

    public static function authorizeUrl(Page $page, string $panel): string
    {
        return '';
    }

    public static function readState(string $state): array
    {
        return [];
    }

    public static function connect(Page $page, string $code): ?InstagramConnection
    {
        return null;
    }

    public static function sync(InstagramConnection $connection): void
    {
    }

    public static function report(Page $page, int $days = 30): array
    {
        return [];
    }
}
