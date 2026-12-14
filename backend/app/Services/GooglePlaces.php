<?php

namespace App\Services;

// Búsqueda de negocios, fotos y reseñas con la API de Google Places.
// En esta demo no se conecta con Google: enabled() es false y todo regresa vacío.
class GooglePlaces
{
    public static function enabled(): bool
    {
        return false;
    }

    public static function search(string $query, ?string $zone = null): array
    {
        return [];
    }

    public static function fromMapsLink(string $text): ?array
    {
        return null;
    }

    public static function area(string $zone): ?array
    {
        return null;
    }

    public static function photo(string $placeId, int $width = 320): ?array
    {
        return null;
    }

    public static function norm(string $text): string
    {
        return '';
    }

    public static function sameName(string $author, string $business): bool
    {
        return false;
    }

    public static function media(string $placeId): ?array
    {
        return null;
    }

    public static function biggerAvatar(string $url): string
    {
        return '';
    }

    public static function photoUrl(string $photoName, int $width = 1600): ?string
    {
        return null;
    }

    public static function website(string $placeId): ?string
    {
        return null;
    }

    public static function details(string $placeId): array
    {
        return [];
    }

    public static function reviewUrl(string $placeId): string
    {
        return '';
    }
}
