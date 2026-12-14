<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

// Headers de seguridad en todas las respuestas de la API (por si el servidor web no los pone).
class SecurityHeaders
{
    public function handle(Request $request, Closure $next)
    {
        $response = $next($request);
        $headers = $response->headers;

        $headers->set('X-Content-Type-Options', 'nosniff');
        $headers->set('X-Frame-Options', 'DENY');
        $headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $headers->set('Permissions-Policy', 'camera=(self), geolocation=(), microphone=()');

        // Las respuestas de login y sesión no se deben guardar en ningún caché.
        if ($request->is('api/auth/*')) {
            $headers->set('Cache-Control', 'no-store');
        }

        return $response;
    }
}
