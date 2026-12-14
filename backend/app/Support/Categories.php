<?php

namespace App\Support;

// Categoría de la mini página a partir de la de Google Maps (misma tabla que frontend/src/components/page/categories.ts).
class Categories
{
    const FROM_GOOGLE = [
        '/caf[eé]|coffee|panader|pasteler|postre|helad|bakery/iu' => 'Cafetería',
        '/bar\b|antro|cantina|discoteca|club nocturno|cervecer|pub\b|night/iu' => 'Bar / Antro',
        '/restaurant|comida|taquer|pizz|marisc|cocina|asador|sushi|hamburgues|food|fonda|loncher|buffet/iu' => 'Restaurante',
        '/barber|peluquer|sal[oó]n|estilis|hair/iu' => 'Barbería / Salón',
        '/spa\b|belleza|u[ñn]as|est[eé]tica|masaje|cosm[eé]t|maquill|beauty|nail/iu' => 'Spa / Belleza',
        '/cl[ií]nic|consultor|m[eé]dic|dentist|dental|doctor|hospital|farmac|psic|fisioter|veterin|[oó]ptic|laborator/iu' => 'Clínica / Consultorio',
        '/hotel|hostal|motel|hospedaje|posada|alojamiento|lodging/iu' => 'Hotel / Hospedaje',
        '/gimnas|gym|deport|crossfit|yoga|pilates|box|fitness/iu' => 'Gimnasio / Deporte',
        '/escuela|colegio|universidad|academia|educaci|curso|guarder|kinder|school/iu' => 'Educación',
        '/taller|mec[aá]nic|servicio|reparaci|lavander|cerrajer|plomer|electric|abogad|contador|inmobiliar|agencia/iu' => 'Servicios / Taller',
        '/tienda|comercio|boutique|ropa|zapater|abarrot|super|mercado|ferreter|joyer|papeler|store|shop/iu' => 'Tienda / Comercio',
    ];

    // Si ninguna coincide, regreso el texto de Google tal cual (recortado a 60 caracteres).
    public static function fromGoogle(?string $googleCategory): ?string
    {
        $googleCategory = trim((string) $googleCategory);
        if ($googleCategory === '') {
            return null;
        }

        foreach (self::FROM_GOOGLE as $pattern => $category) {
            if (preg_match($pattern, $googleCategory)) {
                return $category;
            }
        }

        return mb_substr($googleCategory, 0, 60);
    }
}
