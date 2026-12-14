<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;

class Account extends Model
{
    protected $guarded = [];

    protected $casts = [
        'businesses' => 'array',
        'security_key_locked_until' => 'datetime',
        'trial_used_at' => 'datetime',
        'service_started_at' => 'datetime',
        'deletion_requested_at' => 'datetime',
        'trial_restarted_at' => 'datetime',
    ];

    protected $hidden = ['security_key_hash'];

    // Días gratis antes de pedir la tarjeta bancaria.
    const FREE_DAYS = 30;

    // Intentos fallidos de la clave de seguridad antes de bloquear 30 minutos.
    const MAX_KEY_ATTEMPTS = 5;

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email ?? '',
            'phone' => $this->phone ?? '',
            'plan' => $this->plan,
            'status' => $this->status,
            'registered' => Dates::short($this->created_at),
            'businesses' => $this->businesses ?? [],
            'hasSecurityKey' => (bool) $this->security_key_hash,
            'deletionRequested' => $this->deletion_requested_at ? Dates::short($this->deletion_requested_at) : null,
            'country' => $this->country ?? 'MX',
        ];
    }

    // Revisa la clave de seguridad que llega en el header X-Security-Key.
    // Si la cuenta no tiene clave, no se pide.
    // Con 5 intentos fallidos se bloquean los cambios 30 minutos.
    // Responde 423 con code = security_key para que el frontend sepa que tiene que pedirla.
    public function assertSecurityKey(?string $key): void
    {
        if (! $this->security_key_hash) {
            return;
        }

        if ($this->security_key_locked_until?->isFuture()) {
            $this->denyKey('Demasiados intentos. Espera unos minutos o pide ayuda a ClipCard.');
        }
        if (! $key) {
            $this->denyKey('Escribe tu clave de seguridad para guardar este cambio.');
        }

        $digits = preg_replace('/\D/', '', $key);
        if (! Hash::check($digits, $this->security_key_hash)) {
            $attempts = $this->security_key_attempts + 1;

            if ($attempts >= self::MAX_KEY_ATTEMPTS) {
                $this->forceFill(['security_key_attempts' => 0, 'security_key_locked_until' => now()->addMinutes(30)])->save();
                $this->denyKey('Demasiados intentos. Espera 30 minutos o pide ayuda a ClipCard.');
            }

            $this->forceFill(['security_key_attempts' => $attempts, 'security_key_locked_until' => null])->save();
            $this->denyKey('La clave de seguridad no es correcta.');
        }

        // Si la escribió bien, reinicio los intentos.
        if ($this->security_key_attempts) {
            $this->forceFill(['security_key_attempts' => 0])->save();
        }
    }

    private function denyKey(string $message): never
    {
        abort(response()->json(['message' => $message, 'code' => 'security_key'], 423));
    }

    // Tiene suscripción en Stripe (con tarjeta): en prueba, activa o con un cobro pendiente.
    public function hasPaymentMethod(): bool
    {
        if ($this->stripe_subscription_id) {
            return true;
        }

        return Subscription::where('account_id', $this->id)
            ->whereIn('status', ['Activa', 'Prueba', 'Pago pendiente', 'Por cancelar'])
            ->exists();
    }

    // Cuándo termina el mes gratis. null = cuenta vieja o todavía sin tarjetas.
    public function freeUntil(): ?Carbon
    {
        // Cuenta desde que se activó la primera tarjeta, aunque se haya registrado después.
        $firstActivation = Card::where('account_id', $this->id)->whereNotNull('activated_at')->min('activated_at');

        $start = $this->service_started_at;
        if ($firstActivation) {
            $firstActivation = Carbon::parse($firstActivation);
            if (! $start || $firstActivation->lt($start)) {
                $start = $firstActivation;
            }
        }

        // Si el admin reinició los 30 días, cuentan desde ese momento.
        if ($this->trial_restarted_at && (! $start || $this->trial_restarted_at->gt($start))) {
            $start = $this->trial_restarted_at;
        }

        return self::trialEnd($start);
    }

    // Fin de la prueba para quien empezó en $start: 30 días después.
    // Si empezó durante el piloto, nunca termina antes de que acabe el piloto (se usa la fecha más tardía).
    public static function trialEnd(?Carbon $start): ?Carbon
    {
        if (! $start) {
            return null;
        }

        $end = $start->copy()->addDays(self::FREE_DAYS);

        $pilotEndsConfig = config('catalog.plans.pilot_ends');
        if ($pilotEndsConfig) {
            $pilotEnd = Carbon::parse($pilotEndsConfig)->endOfDay();
            if ($start->lte($pilotEnd) && $pilotEnd->gt($end)) {
                return $pilotEnd;
            }
        }

        return $end;
    }

    // "Reiniciar 30 días" (admin): la prueba empieza otra vez hoy y, si estaba en pausa, sus tarjetas vuelven a funcionar.
    public function restartTrial(?string $by = null): void
    {
        // Redondeo al segundo siguiente: la base de datos no guarda fracciones
        // y, si no, justo después de reiniciar se vería "29 días".
        $this->update(['trial_restarted_at' => now()->ceilSecond()]);

        $message = 'Prueba de 30 días reiniciada'.($by ? " por $by" : '');
        foreach (Card::where('account_id', $this->id)->get() as $card) {
            $card->event($message);
        }
    }

    // Lo que ve el admin sobre la prueba gratis.
    public function trialApi(): array
    {
        return [
            'freeUntil' => $this->freeUntil()?->toDateString(),
            'daysLeft' => $this->freeDaysLeft(),
            'paused' => $this->paused(),
            'hasCard' => $this->hasPaymentMethod(),
            'restartedAt' => $this->trial_restarted_at ? Dates::short($this->trial_restarted_at) : null,
        ];
    }

    // Días completos que le quedan (redondeando hacia abajo, igual que Stripe).
    public function freeDaysLeft(): ?int
    {
        $end = $this->freeUntil();
        if (! $end) {
            return null;
        }

        return max(0, (int) floor(now()->diffInSeconds($end, false) / 86400));
    }

    // Se acabó la prueba y no registró tarjeta: sus tarjetas se pausan hasta que la agregue.
    public function paused(): bool
    {
        $until = $this->freeUntil();

        return $until && now()->gt($until) && ! $this->hasPaymentMethod();
    }

    // Qué texto mostrar del plan (y de qué color), según Stripe y sus tarjetas.
    public function planStatus(): array
    {
        $subscription = Subscription::where('account_id', $this->id)->first();
        $plan = 'Clip'.($subscription?->plan ?? $this->plan ?? 'Máster');
        $hasCards = Card::where('account_id', $this->id)->exists();
        $status = $subscription?->status;

        if (! $hasCards && ! $subscription) {
            $label = 'Sin plan activo';
            $tone = 'none';
        } elseif ($this->paused()) {
            $label = "$plan · en pausa";
            $tone = 'paused';
        } elseif ($status === 'Activa') {
            $label = $plan.(($subscription->annual ?? false) ? ' anual' : '');
            $tone = 'active';
        } elseif ($status === 'Pago pendiente') {
            $label = "$plan · pago pendiente";
            $tone = 'warn';
        } elseif ($status === 'Por cancelar') {
            $label = "$plan · se cancela";
            if ($subscription->renewal_at) {
                $label .= ' el '.Carbon::parse($subscription->renewal_at)->locale('es')->isoFormat('D [de] MMMM');
            }
            $tone = 'warn';
        } elseif ($status === 'Cancelada') {
            $label = 'Plan cancelado';
            $tone = 'paused';
        } else {
            $label = "$plan · prueba piloto";
            $tone = 'trial';
        }

        return ['label' => $label, 'tone' => $tone, 'active' => $tone !== 'none'];
    }

    public function billingApi(): array
    {
        $subscription = Subscription::where('account_id', $this->id)->first();

        $subscriptionData = null;
        if ($subscription) {
            $subscriptionData = [
                'status' => $subscription->status,
                'plan' => $subscription->plan,
                'renewal' => $subscription->renewal_at ? Carbon::parse($subscription->renewal_at)->toDateString() : null,
                'annual' => (bool) ($subscription->annual ?? false),
            ];
        }

        $plan = $subscription?->plan ?? $this->plan ?? 'Máster';

        return [
            'hasCard' => $this->hasPaymentMethod(),
            'freeUntil' => $this->freeUntil()?->toDateString(),
            'daysLeft' => $this->freeDaysLeft(),
            'paused' => $this->paused(),
            'subscription' => $subscriptionData,
            'annualOffer' => [
                'price' => config('catalog.plans.annual_offer')[$plan] ?? 2499,
                'discount' => config('catalog.plans.annual_offer.discount', 30),
            ],
        ];
    }
}
