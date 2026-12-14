<?php

namespace App\Http\Controllers;

use App\Models\Account;
use App\Models\SignupLink;
use App\Models\User;
use App\Services\WhatsApp;
use App\Support\PasswordRules;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    private const LOCKED = 'Demasiados intentos. Por seguridad, espera 15 minutos e intenta de nuevo.';

    // Crea el token de la sesión. Para admins dura 12 horas y para los demás 30 días.
    // También guarda la IP y el navegador para mostrarlos en "Sesiones abiertas".
    public static function session(User $user, Request $request): array
    {
        if ($user->role === 'admin') {
            $hours = config('clipcard.session_hours_admin');
        } else {
            $hours = config('clipcard.session_hours_user');
        }

        $token = $user->createToken('web', ['*'], now()->addHours($hours));
        $token->accessToken->forceFill([
            'ip' => $request->ip(),
            'user_agent' => mb_substr((string) $request->userAgent(), 0, 255),
        ])->save();

        return [...$user->toApi(), 'token' => $token->plainTextToken];
    }

    // Llave para contar los intentos de login de un correo.
    // Se usa igual si el correo existe o no, así no se puede saber qué correos están registrados.
    public static function lockKey(string $email): string
    {
        return 'login:'.sha1(strtolower(trim($email)));
    }

    // Suma un intento fallido. Al llegar al máximo, la cuenta se bloquea 15 minutos.
    public static function failed(string $key, ?User $user): void
    {
        $lockMinutes = config('clipcard.login_lock_minutes');
        RateLimiter::hit($key, $lockMinutes * 60);

        if (! $user) {
            return;
        }

        $attempts = $user->failed_logins + 1;
        $lockedUntil = $user->locked_until;
        if ($attempts >= config('clipcard.login_max_attempts')) {
            $lockedUntil = now()->addMinutes($lockMinutes);
        }

        $user->forceFill([
            'failed_logins' => min(255, $attempts),
            'locked_until' => $lockedUntil,
        ])->save();
    }

    public static function isLocked(string $key, ?User $user): bool
    {
        if (RateLimiter::tooManyAttempts($key, config('clipcard.login_max_attempts'))) {
            return true;
        }

        return $user?->locked_until && $user->locked_until->isFuture();
    }

    public static function succeeded(string $key, User $user): void
    {
        RateLimiter::clear($key);

        if ($user->failed_logins || $user->locked_until) {
            $user->forceFill(['failed_logins' => 0, 'locked_until' => null])->save();
        }
    }

    public function login(Request $request)
    {
        $data = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        $email = strtolower(trim($data['email']));
        $key = self::lockKey($email);
        $user = User::where('email', $email)->first();

        if (self::isLocked($key, $user)) {
            throw ValidationException::withMessages(['email' => self::LOCKED]);
        }

        $passwordOk = $user && Hash::check($data['password'], $user->password);
        if (! $passwordOk || $user->status !== 'Activo') {
            self::failed($key, $user);
            $message = self::isLocked($key, $user) ? self::LOCKED : 'Correo o contraseña incorrectos.';
            throw ValidationException::withMessages(['email' => $message]);
        }

        self::succeeded($key, $user);

        return self::session($user, $request);
    }

    public function register(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:160',
            'phone' => 'required|string|max:30',
            'password' => ['required', 'string', PasswordRules::rule()],
            'terms' => 'accepted',
            'marketing' => 'sometimes|boolean',
            'signupToken' => 'nullable|string|max:40',
        ], [
            'password.min' => PasswordRules::MESSAGE,
            'password.letters' => PasswordRules::MESSAGE,
            'password.numbers' => PasswordRules::MESSAGE,
            'terms.accepted' => 'Debes aceptar los Términos y el Aviso de Privacidad.',
            'phone.required' => 'Escribe tu WhatsApp: ahí te llega la clave de tu tarjeta.',
        ]);

        // El WhatsApp es obligatorio porque ahí se manda la clave de activación de la tarjeta.
        $phone = WhatsApp::normalize($data['phone']);
        if (! $phone) {
            throw ValidationException::withMessages(['phone' => 'Escribe un WhatsApp de México de 10 dígitos.']);
        }

        $email = strtolower(trim($data['email']));
        if (User::where('email', $email)->exists()) {
            throw ValidationException::withMessages(['email' => 'Este correo ya está registrado. Inicia sesión.']);
        }

        $user = User::create([
            'name' => $data['name'],
            'phone' => $phone,
            'password' => $data['password'],
            'email' => $email,
            'role' => 'client',
            'plan' => 'basic',
            // Guardamos cuándo aceptó y qué versión de los términos, como evidencia.
            'terms_accepted_at' => now(),
            'terms_version' => config('legal.terms_version'),
            'marketing_opt_in' => (bool) ($data['marketing'] ?? false),
        ]);

        $link = null;
        if (! empty($data['signupToken'])) {
            $link = SignupLink::valid($data['signupToken']);
            if (! $link) {
                throw ValidationException::withMessages(['signupToken' => 'Esta liga ya se usó o venció. Pide una nueva a ClipCard.']);
            }
        }

        $account = Account::create([
            'user_id' => $user->id,
            'name' => $user->name,
            'email' => $email,
            'phone' => $phone,
        ]);

        // Si llegó con una liga de registro, su negocio y sus tarjetas se ligan solos.
        if ($link) {
            $link->redeem($user, $account);
        }

        return self::session($user, $request);
    }

    // Marca un tutorial como visto (o saltado) para que no vuelva a aparecer.
    public function tour(Request $request)
    {
        $data = $request->validate(['tour' => 'required|in:vendor,client']);
        $user = $request->user();

        $tours = $user->tours ?? [];
        $tours[$data['tour']] = true;
        $user->update(['tours' => $tours]);

        return $user->toApi();
    }

    // Cambiar la contraseña desde la cuenta. Cierra las otras sesiones.
    public function changePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => 'required|string',
            'password' => ['required', 'string', 'confirmed', 'different:current_password', PasswordRules::rule()],
        ], [
            'password.min' => PasswordRules::MESSAGE,
            'password.letters' => PasswordRules::MESSAGE,
            'password.numbers' => PasswordRules::MESSAGE,
            'password.confirmed' => 'Las contraseñas no coinciden.',
            'password.different' => 'La nueva contraseña debe ser distinta a la actual.',
        ]);

        $user = $request->user();
        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'La contraseña actual no es correcta.']);
        }

        $user->update(['password' => $data['password'], 'must_change_password' => false]);
        $user->tokens()->where('id', '!=', $user->currentAccessToken()?->id)->delete();

        return response()->noContent();
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    // Todavía no hay correo configurado. Siempre responde lo mismo para no revelar qué correos existen.
    public function sendResetLink()
    {
        return response()->noContent();
    }

    public function resetPassword()
    {
        return response()->noContent();
    }
}
