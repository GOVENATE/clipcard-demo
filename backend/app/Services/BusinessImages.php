<?php

namespace App\Services;

use App\Models\Page;

// Busca el logo y la foto de portada del negocio (Google, Facebook o su sitio web).
// En esta demo no se conecta a internet: todo regresa vacío.
class BusinessImages
{
    public const SOURCES = [
        'profile' => 'Foto de perfil de Google',
        'facebook' => 'Facebook',
        'website' => 'Sitio web',
        'maps' => 'Google Maps',
        'photo' => 'Foto del negocio en Google',
        'google' => 'Google Maps',
    ];

    public static function refresh(Page $page, bool $force = false, bool $dryRun = false): array
    {
        return [];
    }

    public static function preview(?string $placeId, ?string $website): array
    {
        return [];
    }

    public static function fromScraper(Page $page, array $place): void
    {
    }

    public static function rankCovers(array $photos): array
    {
        return [];
    }

    public static function bigger(string $url): string
    {
        return '';
    }

    public static function logoFromWebsite(string $url): ?string
    {
        return null;
    }

    public static function logoFromHtml(string $html, string $base): ?string
    {
        return null;
    }

    public static function logoCandidates(string $html, string $base): array
    {
        return [];
    }

    public static function ogImage(string $html, string $base): ?string
    {
        return null;
    }

    public static function finalUrl(string $url): ?string
    {
        return null;
    }

    public static function store(string $url, bool $photo): ?string
    {
        return null;
    }

    public static function save(string $url, string $kind, bool $save = true): ?array
    {
        return null;
    }

    public static function look(string $bytes): ?string
    {
        return null;
    }

    public static function similar(string $a, string $b): bool
    {
        return false;
    }
}
