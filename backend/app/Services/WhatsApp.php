<?php

namespace App\Services;

// Mensajes por WhatsApp. En esta demo no se manda nada; solo funciona normalize().
class WhatsApp
{
    public static function enabled(): bool
    {
        return false;
    }

    // Deja el número como 52 + 10 dígitos. Regresa null si no es un celular de México.
    public static function normalize(?string $phone): ?string
    {
        $digits = preg_replace('/\D/', '', (string) $phone);

        // Mucha gente todavía escribe el formato viejo (044 o 045 + 10 dígitos). Le quito el prefijo.
        if (strlen($digits) === 13 && (str_starts_with($digits, '044') || str_starts_with($digits, '045'))) {
            $digits = substr($digits, 3);
        }

        if (strlen($digits) === 10) {
            return '52'.$digits;
        }
        if (strlen($digits) === 12 && str_starts_with($digits, '52')) {
            return $digits;
        }
        // 52 + 1 + 10 dígitos (formato anterior de celulares): quito el 1.
        if (strlen($digits) === 13 && str_starts_with($digits, '521')) {
            return '52'.substr($digits, 3);
        }

        return null;
    }

    public static function sendActivationCode(string $phone, string $publicId, string $code): void
    {
    }

    public static function sendLoyaltyCard(string $phone, string $name, string $business, string $urlSuffix): void
    {
    }
}
