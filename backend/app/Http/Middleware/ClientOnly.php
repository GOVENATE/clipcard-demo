<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

// Solo deja pasar a clientes (dueños de negocio) con la cuenta activa.
class ClientOnly
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();

        if (! $user || $user->role !== 'client' || $user->status !== 'Activo') {
            abort(403, 'No tienes permiso para esto.');
        }

        return $next($request);
    }
}
