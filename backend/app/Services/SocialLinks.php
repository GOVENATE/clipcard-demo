<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

// Lee la página de un negocio y saca los links a sus redes (Instagram, Facebook, TikTok y WhatsApp).
// Como el servidor abre la URL, solo dejo sitios públicos (nada de direcciones internas)
// y con límite de tiempo y de tamaño.
class SocialLinks
{
    // Para las pruebas: permite cambiar cómo se resuelve el DNS.
    public static ?\Closure $resolver = null;

    private const MAX_BYTES = 600000;

    // Rutas de esas redes que no son un perfil (botones de compartir, publicaciones, etc.).
    private const SKIP = [
        'share', 'sharer', 'sharer.php', 'dialog', 'plugins', 'tr', 'login', 'policies', 'legal', 'about',
        'explore', 'p', 'reel', 'reels', 'stories', 'tv', 'hashtag', 'intent', 'watch', 'groups', 'events',
        'help', 'privacy', 'business', 'ads', 'sharing', 'embed', 'video', 'discover', 'accounts', 'direct',
        'web', 'developer', 'developers', 'docs', 'home', 'search', 'marketplace', 'gaming', 'photo.php',
        'photo', 'permalink.php', 'story.php', 'l.php', 'signup', 'recover', 'settings', 'notifications',
        'messages', 'friends', 'tag', 'music', 'live', 'upload', 'foryou', 'following', 'trending',
    ];

    private static function empty(): array
    {
        return ['instagram' => null, 'facebook' => null, 'tiktok' => null, 'whatsapp' => null];
    }

    // Redes del negocio a partir del "sitio web" que tiene en Google.
    // Muchos negocios ponen ahí su Instagram o Facebook: en ese caso lo uso directo.
    // Si es una página propia, la leo para buscar sus redes.
    public static function fromWebsite(string $url): array
    {
        $direct = self::extract($url);
        if (array_filter($direct)) {
            return [...$direct, 'websiteIsSocial' => true];
        }

        return self::fromPage($url);
    }

    private static function fromPage(string $url): array
    {
        if (! self::isPublicUrl($url)) {
            return self::empty();
        }

        // Si la página redirige, reviso que el nuevo destino también sea público.
        $checkRedirect = function ($request, $response, $uri) {
            if (! self::isPublicUrl((string) $uri)) {
                throw new \RuntimeException('Redirección a un destino no permitido.');
            }
        };

        try {
            $response = Http::timeout(6)
                ->connectTimeout(3)
                ->withHeaders([
                    'User-Agent' => 'Mozilla/5.0 (compatible; ClipCardBot/1.0)',
                    'Accept' => 'text/html',
                ])
                ->withOptions([
                    'allow_redirects' => [
                        'max' => 3,
                        'protocols' => ['http', 'https'],
                        'on_redirect' => $checkRedirect,
                    ],
                ])
                ->get($url);
        } catch (\Throwable) {
            return self::empty();
        }

        if (! $response->successful()) {
            return self::empty();
        }

        // Si el sitio terminó en su Instagram, Facebook o TikTok, esa es la red.
        // No leo los links de adentro (la página de Instagram trae links de Facebook que no son del negocio).
        $finalUrl = (string) ($response->effectiveUri() ?? $url);
        $direct = self::extract($finalUrl);
        if (array_filter($direct)) {
            return [...$direct, 'websiteIsSocial' => true];
        }

        return self::extract(substr($response->body(), 0, self::MAX_BYTES));
    }

    // Busca links de redes en un texto (HTML o una sola URL). Se queda con el primero de cada red.
    public static function extract(string $html): array
    {
        $found = self::empty();
        $html = str_replace(['\\/', '&amp;'], ['/', '&'], $html);
        preg_match_all('~https?://[^\s"\'<>\\\\)]+~i', $html, $matches);

        foreach (array_unique($matches[0]) as $link) {
            $parts = parse_url(rtrim($link, '.,;'));
            if (! $parts || empty($parts['host'])) {
                continue;
            }

            $host = strtolower(preg_replace('~^(www|m|web|l)\.~', '', $parts['host']));
            $path = array_values(array_filter(explode('/', $parts['path'] ?? '')));

            // instagram.com/_u/usuario es para abrir la app; el usuario es lo que sigue.
            if (strtolower($path[0] ?? '') === '_u') {
                array_shift($path);
            }
            $first = $path[0] ?? '';
            $isFacebook = in_array($host, ['facebook.com', 'fb.com'], true);

            if ($host === 'instagram.com') {
                if (! $found['instagram'] && self::isProfile($first)) {
                    $found['instagram'] = "https://instagram.com/{$first}";
                }
                continue;
            }

            if ($isFacebook && ! $found['facebook'] && $first === 'profile.php') {
                // Perfiles sin nombre de usuario: facebook.com/profile.php?id=123
                parse_str($parts['query'] ?? '', $query);
                if (ctype_digit((string) ($query['id'] ?? ''))) {
                    $found['facebook'] = "https://facebook.com/profile.php?id={$query['id']}";
                }
                continue;
            }

            if ($isFacebook && ! $found['facebook']) {
                $isPage = self::isProfile($first) && $first !== 'pages' && ! str_starts_with(strtolower($first), 'ig_');
                if ($isPage) {
                    $found['facebook'] = "https://facebook.com/{$first}";
                    continue;
                }
            }

            if ($host === 'tiktok.com' && ! $found['tiktok'] && str_starts_with($first, '@') && strlen($first) > 1) {
                $found['tiktok'] = "https://www.tiktok.com/{$first}";
                continue;
            }

            if ($found['whatsapp']) {
                continue;
            }

            $phone = null;
            if ($host === 'wa.me') {
                $phone = $first;
            } elseif ($host === 'api.whatsapp.com' || $host === 'whatsapp.com') {
                parse_str($parts['query'] ?? '', $query);
                $phone = $query['phone'] ?? null;
            }

            $digits = preg_replace('/\D/', '', (string) $phone);
            if (strlen($digits) >= 10 && strlen($digits) <= 15) {
                $found['whatsapp'] = "https://wa.me/{$digits}";
            }
        }

        return $found;
    }

    private static function isProfile(string $segment): bool
    {
        if ($segment === '' || in_array(strtolower($segment), self::SKIP, true)) {
            return false;
        }

        return preg_match('~^[A-Za-z0-9._%-]{2,80}$~', $segment) === 1;
    }

    // Solo http(s) a direcciones públicas: nada de localhost ni redes privadas.
    public static function isPublicUrl(string $url): bool
    {
        return self::publicIps($url) !== null;
    }

    // Las IPs públicas a las que apunta la URL, o null si no se permite.
    // Quien descarga debe conectarse a estas mismas IPs, para que el DNS no pueda
    // cambiar la respuesta entre que reviso y que descargo.
    public static function publicIps(string $url): ?array
    {
        $parts = parse_url($url);
        if (! $parts || empty($parts['host'])) {
            return null;
        }

        $scheme = strtolower($parts['scheme'] ?? '');
        if ($scheme !== 'http' && $scheme !== 'https') {
            return null;
        }
        if (isset($parts['user']) || isset($parts['pass'])) {
            return null;
        }
        if (isset($parts['port']) && ! in_array((int) $parts['port'], [80, 443], true)) {
            return null;
        }

        $host = trim($parts['host'], '[]');
        if (filter_var($host, FILTER_VALIDATE_IP)) {
            $ips = [$host];
        } elseif (self::$resolver) {
            $ips = (self::$resolver)($host);
        } else {
            $ips = gethostbynamel($host) ?: [];
        }

        if (! $ips) {
            return null;
        }

        foreach ($ips as $ip) {
            if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                return null;
            }
        }

        return array_values($ips);
    }
}
