<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Link prohibido que agrega el admin. Puede ser:
// - domain: un dominio y sus subdominios
// - word: una palabra dentro del dominio
// - tld: una terminación, como .tk
class BlockedDomain extends Model
{
    protected $guarded = [];
    protected $casts = ['active' => 'boolean'];

    const TYPES = ['domain', 'word', 'tld'];

    // Guardo las listas en memoria para leer la tabla solo una vez por petición.
    private static ?array $cache = null;

    public static function lists(): array
    {
        if (self::$cache !== null) {
            return self::$cache;
        }

        $lists = ['domain' => [], 'word' => [], 'tld' => []];

        try {
            $blocked = self::where('active', true)->get(['type', 'pattern']);
            foreach ($blocked as $item) {
                $lists[$item->type][] = $item->pattern;
            }
        } catch (\Throwable) {
            // Si la tabla todavía no existe, solo se usa la lista de config/linkguard.php.
        }

        self::$cache = $lists;

        return $lists;
    }

    public static function forget(): void
    {
        self::$cache = null;
    }

    // Limpia lo que escribe el admin. Ejemplos: "https://www.Sitio.com/x" => "sitio.com", ".TK" => "tk".
    public static function clean(string $type, string $pattern): string
    {
        $pattern = strtolower(trim($pattern));

        if ($type === 'tld') {
            return ltrim($pattern, '.');
        }

        if ($type === 'domain') {
            $url = str_contains($pattern, '://') ? $pattern : "http://$pattern";
            $host = parse_url($url, PHP_URL_HOST) ?: $pattern;

            return preg_replace('/^www\./', '', rtrim($host, '.'));
        }

        return $pattern;
    }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'pattern' => $this->pattern,
            'type' => $this->type,
            'reason' => $this->reason,
            'active' => $this->active,
        ];
    }
}
