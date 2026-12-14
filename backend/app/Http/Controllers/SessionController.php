<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

// Sesiones abiertas del usuario: verlas y cerrarlas.
class SessionController extends Controller
{
    private function currentTokenId(Request $request): ?int
    {
        $current = $request->user()->currentAccessToken();
        if ($current instanceof PersonalAccessToken) {
            return $current->id;
        }

        return null;
    }

    public function sessions(Request $request)
    {
        $currentId = $this->currentTokenId($request);

        // Solo las que no han vencido.
        $tokens = $request->user()->tokens()
            ->where(function ($query) {
                $query->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->orderByDesc('last_used_at')
            ->orderByDesc('id')
            ->get();

        $sessions = [];
        foreach ($tokens as $token) {
            $sessions[] = [
                'id' => $token->id,
                'device' => self::device($token->user_agent),
                'ip' => $token->ip,
                'lastUsedAt' => ($token->last_used_at ?? $token->created_at)?->toIso8601String(),
                'createdAt' => $token->created_at?->toIso8601String(),
                'expiresAt' => $token->expires_at?->toIso8601String(),
                'current' => $token->id === $currentId,
            ];
        }

        return $sessions;
    }

    public function closeSession(Request $request, int $id)
    {
        $request->user()->tokens()->where('id', $id)->delete();

        return response()->noContent();
    }

    // Cierra todas las sesiones menos la actual.
    public function closeOthers(Request $request)
    {
        $query = $request->user()->tokens();

        $currentId = $this->currentTokenId($request);
        if ($currentId) {
            $query->where('id', '!=', $currentId);
        }
        $query->delete();

        return response()->noContent();
    }

    // Convierte el user agent en algo legible, como "iPhone · Safari" o "Mac · Chrome".
    private static function device(?string $userAgent): string
    {
        $userAgent = (string) $userAgent;

        if (str_contains($userAgent, 'iPhone')) {
            $os = 'iPhone';
        } elseif (str_contains($userAgent, 'iPad')) {
            $os = 'iPad';
        } elseif (str_contains($userAgent, 'Android')) {
            $os = 'Android';
        } elseif (str_contains($userAgent, 'Mac OS')) {
            $os = 'Mac';
        } elseif (str_contains($userAgent, 'Windows')) {
            $os = 'Windows';
        } elseif (str_contains($userAgent, 'Linux')) {
            $os = 'Linux';
        } else {
            $os = 'Dispositivo';
        }

        // El orden importa: Edge también dice "Chrome" y Chrome también dice "Safari".
        if (str_contains($userAgent, 'Edg/')) {
            $browser = 'Edge';
        } elseif (str_contains($userAgent, 'Chrome/')) {
            $browser = 'Chrome';
        } elseif (str_contains($userAgent, 'Firefox/')) {
            $browser = 'Firefox';
        } elseif (str_contains($userAgent, 'Safari/')) {
            $browser = 'Safari';
        } else {
            return $os;
        }

        return "$os · $browser";
    }
}
