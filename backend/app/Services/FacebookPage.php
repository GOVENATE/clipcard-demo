<?php

namespace App\Services;

// Datos de la página de Facebook del negocio (foto y portada).
// En esta demo no se conecta con Facebook: todo regresa vacío.
class FacebookPage
{
    public static function pageId(?string $url): ?string
    {
        return null;
    }

    public static function resolve(?string $url): ?string
    {
        return null;
    }

    public static function picture(string $pageId): ?string
    {
        return null;
    }

    public static function coverEnabled(): bool
    {
        return false;
    }

    public static function cover(string $pageId): ?string
    {
        return null;
    }
}
