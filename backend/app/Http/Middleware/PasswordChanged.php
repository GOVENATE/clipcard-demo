<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

// Si alguien entró con una contraseña temporal (vendedores y staff nuevos),
// tiene que cambiarla antes de usar el sistema.
class PasswordChanged
{
    public function handle(Request $request, Closure $next)
    {
        if ($request->user()?->must_change_password) {
            return response()->json([
                'message' => 'Crea tu propia contraseña para continuar.',
                'code' => 'change_password',
            ], 423);
        }

        return $next($request);
    }
}
