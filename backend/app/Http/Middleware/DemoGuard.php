<?php

namespace App\Http\Middleware;

use App\Support\Demo;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

// En la demo todos usan los mismos usuarios, así que bloqueo:
// - lo que dejaría fuera a los demás (contraseñas, claves de seguridad, cerrar sesiones, borrar cuentas)
// - lo que cuesta dinero o llama a servicios reales (Google, IA, WhatsApp, Stripe, Instagram)
// Todo lo demás se puede probar, porque la demo se reinicia sola.
class DemoGuard
{
    // [método, ruta sin el /api/ del inicio]. El * funciona como comodín.
    const BLOCKED = [
        // Cuenta y sesiones
        ['POST', 'auth/password'],
        ['POST', 'auth/forgot'],
        ['POST', 'auth/reset'],
        ['DELETE', 'auth/sessions*'],

        // Panel del negocio
        ['PATCH', 'app/settings/profile'],
        ['POST', 'app/settings/delete-request'],
        ['POST', 'app/billing/*'],
        ['POST', 'app/cards/*/request-code'],
        ['POST', 'app/pages/*/instagram/connect'],
        ['POST', 'app/pages/*/google-reviews/refresh'],
        ['GET', 'app/places'],
        ['GET', 'app/businesses/*'],
        ['POST', 'app/pages/*/menu/import'],

        // Panel del vendedor
        ['GET', 'vendor/places'],
        ['GET', 'vendor/businesses/*'],
        ['POST', 'vendor/cards/*/access/reset'],

        // Panel del admin
        ['GET', 'admin/businesses'],
        ['GET', 'admin/businesses/*'],
        ['POST', 'admin/pages/*/images'],
        ['POST', 'admin/pages/*/google-reviews/refresh'],
        ['POST', 'admin/pages/*/menu/import'],
        ['POST', 'admin/accounts/*/temp-password'],
        ['POST', 'admin/accounts/*/security-key'],
        ['DELETE', 'admin/accounts/*/security-key'],
        ['DELETE', 'admin/accounts/*'],
        ['POST', 'admin/staff'],
        ['PATCH', 'admin/staff/*'],
        ['POST', 'admin/vendors'],
        ['PATCH', 'admin/vendors/*'],
        ['DELETE', 'admin/vendors/*'],

        // Público y tienda
        ['POST', 'public/r/*/menu/ask'],
        ['GET', 'shop/demo/places'],
        ['POST', 'shop/demo/pages'],
        ['POST', 'shop/orders'],
        ['POST', 'orders'],
    ];

    public function handle(Request $request, Closure $next)
    {
        if (! Demo::enabled()) {
            return $next($request);
        }

        $path = preg_replace('#^api/#', '', $request->path());

        foreach (self::BLOCKED as [$method, $pattern]) {
            if ($request->isMethod($method) && Str::is($pattern, $path)) {
                return response()->json([
                    'message' => 'Esto no se puede probar en la demo. En tu cuenta real sí funciona. ¿Dudas? Escríbenos por WhatsApp.',
                    'code' => 'demo',
                ], 403);
            }
        }

        return $next($request);
    }
}
