<?php

namespace App\Providers;

use App\Support\Sql;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
    }

    public function boot(): void
    {
        $this->rateLimits();
        $this->queryMacros();
    }

    // Límites de peticiones del programa de lealtad.
    private function rateLimits(): void
    {
        // Unirse: muchos clientes comparten la misma IP (el WiFi del café, datos móviles),
        // así que limito por teléfono, y el límite por IP solo frena abusos.
        RateLimiter::for('loyalty-join', function (Request $request) {
            $phone = substr(preg_replace('/\D/', '', (string) $request->input('phone')), -10);

            return [
                Limit::perMinute(5)->by('join-phone:'.$request->route('publicId').':'.$phone),
                Limit::perMinute(120)->by('join-ip:'.$request->ip()),
            ];
        });

        // La tarjeta del cliente se actualiza cada 8 segundos (unas 8 veces por minuto), así que 30 sobra.
        // Por IP aguanta un café lleno.
        RateLimiter::for('loyalty-card', function (Request $request) {
            return [
                Limit::perMinute(30)->by('card:'.strtoupper((string) $request->route('token'))),
                Limit::perMinute(600)->by('card-ip:'.$request->ip()),
            ];
        });

        // En la caja en hora pico: escanear y sellar son 2 peticiones por cliente.
        RateLimiter::for('loyalty-panel', function (Request $request) {
            $key = $request->user()?->id ?: $request->ip();

            return Limit::perMinute(300)->by('loyalty-panel:'.$key);
        });
    }

    // whereContains('nombre', $texto): búsqueda "contiene" segura.
    // El texto va como parámetro y sus % y _ se buscan como texto normal.
    private function queryMacros(): void
    {
        Builder::macro('whereContains', function (string $column, string $text, string $boolean = 'and') {
            // Aquí $this es el Builder.
            $sql = $this->getGrammar()->wrap($column)." LIKE ? ESCAPE '".Sql::ESCAPE."'";

            return $this->whereRaw($sql, [Sql::contains($text)], $boolean);
        });

        Builder::macro('orWhereContains', function (string $column, string $text) {
            return $this->whereContains($column, $text, 'or');
        });
    }
}
