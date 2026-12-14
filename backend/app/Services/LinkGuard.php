<?php

namespace App\Services;

use App\Models\BlockedDomain;
use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

// Revisa los links antes de guardarlos en una tarjeta o mini página:
// - solo http(s) a sitios públicos
// - nada de dominios bloqueados (adultos, apuestas, acortadores...)
// - cada red social en su propio dominio
// - y, si hay clave, se revisa con Google Safe Browsing
class LinkGuard
{
    const MESSAGE = 'Este enlace no está permitido.';

    // Dominios válidos de cada red. Así un botón de "Instagram" no puede llevar a otra página.
    const SOCIAL = [
        'instagram' => ['instagram.com', 'instagr.am'],
        'facebook' => ['facebook.com', 'fb.com', 'fb.me', 'm.me'],
        'tiktok' => ['tiktok.com'],
        'whatsapp' => ['wa.me', 'whatsapp.com', 'api.whatsapp.com', 'wa.link'],
        'google' => ['google.com', 'g.page', 'goo.gl', 'maps.app.goo.gl', 'google.com.mx', 'search.google.com', 'maps.google.com'],
    ];

    // Destino de la tarjeta => tipo de link que se espera.
    const BY_DESTINATION = [
        'Instagram' => 'instagram',
        'Facebook' => 'facebook',
        'WhatsApp' => 'whatsapp',
        'Google Reviews' => null,
    ];

    // Regla para usar en validate(), por ejemplo: LinkGuard::rule('instagram')
    public static function rule(?string $kind = null): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) use ($kind) {
            if ($value === null || $value === '') {
                return;
            }
            if (! is_string($value)) {
                $fail(self::MESSAGE);

                return;
            }

            $error = self::check($value, $kind);
            if ($error) {
                $fail($error);
            }
        };
    }

    // Regresa null si el link se puede guardar. Si no, regresa el mensaje para mostrar.
    public static function check(string $url, ?string $kind = null): ?string
    {
        $parts = parse_url(trim($url));
        $scheme = strtolower($parts['scheme'] ?? '');
        $host = strtolower(rtrim($parts['host'] ?? '', '.'));

        if ($scheme !== 'http' && $scheme !== 'https') {
            return self::MESSAGE;
        }
        if ($host === '' || isset($parts['user']) || isset($parts['pass'])) {
            return self::MESSAGE;
        }
        if (isset($parts['port']) && ! in_array((int) $parts['port'], [80, 443], true)) {
            return self::MESSAGE;
        }

        // Si es una IP, tiene que ser pública. Si es un nombre, nada de localhost ni dominios internos.
        $ip = trim($host, '[]');
        if (filter_var($ip, FILTER_VALIDATE_IP)) {
            if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                return self::MESSAGE;
            }
        } elseif (! str_contains($host, '.') || preg_match('/(^|\.)(localhost|local|internal|lan|test)$/', $host)) {
            return self::MESSAGE;
        }

        $host = preg_replace('/^www\./', '', $host);

        if ($kind && isset(self::SOCIAL[$kind]) && ! self::isDomainOf($host, self::SOCIAL[$kind])) {
            $networkName = $kind === 'google' ? 'Google' : ucfirst($kind);

            return 'Este enlace no es de '.$networkName.'.';
        }

        // Listas de bloqueo: las del archivo de configuración y las que agrega el admin.
        $extra = BlockedDomain::lists();

        $blockedDomains = [...config('linkguard.blocked_domains', []), ...$extra['domain']];
        if (self::isDomainOf($host, $blockedDomains)) {
            return self::MESSAGE;
        }

        $blockedWords = [...config('linkguard.blocked_words', []), ...$extra['word']];
        foreach ($blockedWords as $word) {
            if (str_contains($host, $word)) {
                return self::MESSAGE;
            }
        }

        foreach ($extra['tld'] as $tld) {
            if (str_ends_with($host, '.'.$tld)) {
                return 'Esta terminación de dominio (.'.$tld.') no está permitida.';
            }
        }

        if (self::unsafe($url)) {
            return 'Este enlace aparece como peligroso (Google Safe Browsing).';
        }

        return null;
    }

    // true si $host es uno de esos dominios o un subdominio de alguno.
    private static function isDomainOf(string $host, array $domains): bool
    {
        foreach ($domains as $domain) {
            if ($host === $domain || str_ends_with($host, '.'.$domain)) {
                return true;
            }
        }

        return false;
    }

    // Pregunta a Google Safe Browsing si el link tiene malware o phishing.
    // Si la consulta falla, no bloqueo el link. La respuesta se guarda un día.
    public static function unsafe(string $url): bool
    {
        $key = config('linkguard.safe_browsing_key');
        if (! $key) {
            return false;
        }

        return Cache::remember('linkguard:'.sha1($url), now()->addDay(), function () use ($url, $key) {
            try {
                $response = Http::timeout(5)->post('https://safebrowsing.googleapis.com/v4/threatMatches:find?key='.urlencode($key), [
                    'client' => ['clientId' => 'clipcard', 'clientVersion' => '1.0'],
                    'threatInfo' => [
                        'threatTypes' => ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
                        'platformTypes' => ['ANY_PLATFORM'],
                        'threatEntryTypes' => ['URL'],
                        'threatEntries' => [['url' => $url]],
                    ],
                ])->throw();

                return ! empty($response->json('matches'));
            } catch (\Throwable $e) {
                report($e);

                return false;
            }
        });
    }
}
