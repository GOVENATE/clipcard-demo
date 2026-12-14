<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class Card extends Model
{
    // El id es texto (TC-0001), no un número autoincrementable.
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];

    protected $casts = [
        'activated_at' => 'datetime',
        'vendor_activated_at' => 'datetime',
        'wifi_password' => 'encrypted',
        'activated_by' => 'integer',
        'chip_written_at' => 'datetime',
        'content_changed_at' => 'datetime',
        'assigned_vendor_id' => 'integer',
        'account_id' => 'integer',
        'page_id' => 'integer',
        'trial_restarted_at' => 'datetime',
    ];

    // Letras y números para los códigos (sin I, O, 0 ni 1, que se confunden).
    const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    // Columnas que se graban en el chip. Si cambia alguna, hay que volver a grabarlo.
    const CHIP_CONTENT = ['wifi_network_id', 'wifi_ssid', 'wifi_password', 'page_id', 'destination'];

    // Por ahora solo se vende Máster. Las cuentas que ya tienen Plus se respetan.
    const PLANS = ['Máster'];
    const PLAN_RANK = ['Máster' => 1, 'Plus' => 2];

    // Piezas que solo llevan QR y no tienen chip.
    public const NO_NFC = 'Sin NFC';

    protected static function booted(): void
    {
        // Si cambia lo que va en el chip, guardo cuándo, para saber que hay que regrabarlo.
        static::saving(function (Card $card) {
            if ($card->exists && $card->isDirty(self::CHIP_CONTENT)) {
                $card->content_changed_at = now();
            }
        });

        // Cuando la tarjeta entra a una cuenta:
        static::saved(function (Card $card) {
            $enteredAccount = $card->account_id && ($card->wasChanged('account_id') || $card->wasRecentlyCreated);
            if (! $enteredAccount) {
                return;
            }

            // 1. Los 30 días gratis cuentan desde la tarjeta que se activó primero.
            //    Así, registrarse después no reinicia la prueba.
            $start = self::where('account_id', $card->account_id)->whereNotNull('activated_at')->min('activated_at') ?? now();
            Account::whereKey($card->account_id)
                ->where(function ($query) use ($start) {
                    $query->whereNull('service_started_at')->orWhere('service_started_at', '>', $start);
                })
                ->update(['service_started_at' => $start]);

            // 2. Guardo la "foto inicial" de la cuenta para compararla en los reportes por correo.
            try {
                AccountSnapshot::capture($card->account_id);
            } catch (\Throwable $e) {
                report($e);
            }
        });
    }

    // El WiFi que se graba en el chip (para conectar al acercar un Android).
    // Puede ser el de la tarjeta de WiFi directo o el de su mini web. null = solo se graba el link.
    public function chipWifi(): ?array
    {
        if ($this->destination === 'WiFi') {
            $wifi = $this->wifi();
            if ($wifi) {
                return ['ssid' => $wifi['ssid'], 'password' => $wifi['password']];
            }
        }

        $page = $this->page_id ? Page::find($this->page_id) : null;
        if ($page && ($page->sections['wifi'] ?? false) && ! empty($page->wifi['ssid'])) {
            return ['ssid' => $page->wifi['ssid'], 'password' => $page->wifi['password'] ?? null];
        }

        return null;
    }

    // true si el chip se grabó antes del último cambio y hay que regrabarlo.
    public function chipStale(): bool
    {
        if (! $this->uid || ! $this->chip_written_at || ! $this->content_changed_at) {
            return false;
        }

        return $this->content_changed_at->gt($this->chip_written_at);
    }

    // 1 => "TC-0001"
    public static function tcId(int $number): string
    {
        return 'TC-'.str_pad((string) $number, 4, '0', STR_PAD_LEFT);
    }

    // A dónde puede llevar esta tarjeta. null = a cualquier lado.
    public function allowedDestinations(): ?array
    {
        if ($this->product === 'Placa') {
            return ['WiFi']; // la placa WiFi solo conecta al WiFi
        }
        if (! $this->plan) {
            return null;
        }

        return ['Mini página', 'WiFi'];
    }

    // Código de activación nuevo, con el mismo formato que los del empaque (XXXX-XXXX-XX).
    public static function newActivationCode(): string
    {
        do {
            $code = self::code(4).'-'.self::code(4).'-'.self::code(2);
        } while (self::where('activation_code', $code)->exists());

        return $code;
    }

    public static function code(int $length): string
    {
        $code = '';
        for ($i = 0; $i < $length; $i++) {
            $code .= self::ALPHA[random_int(0, strlen(self::ALPHA) - 1)];
        }

        return $code;
    }

    public static function nextNumber(): int
    {
        // Uso SIGNED porque funciona en MySQL y SQLite (INTEGER no existe en MySQL).
        return (int) self::query()->max(DB::raw('CAST(SUBSTR(id, 4) AS SIGNED)')) + 1;
    }

    // El QR de una placa WiFi apunta al link de la placa (la red se puede cambiar desde el panel).
    public function plateQr(): ?string
    {
        if ($this->product !== 'Placa') {
            return null;
        }

        return config('clipcard.site_url').'/r/'.$this->public_id.'?src=qr';
    }

    // La red WiFi de la tarjeta: la red guardada que eligió o, en tarjetas viejas, la que se guardó en la tarjeta.
    public function wifi(): ?array
    {
        if ($this->wifi_network_id) {
            $network = WifiNetwork::find($this->wifi_network_id);
            if ($network) {
                return ['ssid' => $network->ssid, 'password' => $network->password, 'networkId' => $network->id];
            }
        }

        if ($this->wifi_ssid) {
            return ['ssid' => $this->wifi_ssid, 'password' => $this->wifi_password, 'networkId' => null];
        }

        return null;
    }

    public function sale(): HasOne
    {
        return $this->hasOne(Sale::class, 'card_id', 'id');
    }

    // Corrige el chip: esta tarjeta se queda con este UID.
    // Si el UID estaba en otra tarjeta (se grabó con el ID equivocado), se lo quito a esa otra:
    // si no estaba activa vuelve a "Pendiente de programación"; si estaba activa solo pierde el UID.
    // Regresa el ID de la otra tarjeta, o null.
    public function moveChip(string $uid, ?string $by = null): ?string
    {
        $uid = strtoupper($uid);
        $byText = $by ? " ({$by})" : '';

        return DB::transaction(function () use ($uid, $by, $byText) {
            $other = self::where('uid', $uid)->where('id', '!=', $this->id)->lockForUpdate()->first();

            if ($other) {
                $otherStatus = $other->status;
                if (in_array($other->status, ['Disponible', 'Asignada'], true)) {
                    $otherStatus = 'Pendiente de programación';
                }
                $other->update(['uid' => null, 'chip_written_at' => null, 'status' => $otherStatus]);
                $other->event("Su chip era de {$this->public_id}: se corrigió{$byText}. Hay que grabarle chip de nuevo.");
            }

            $status = $this->status === 'Pendiente de programación' ? 'Disponible' : $this->status;
            $this->update(['uid' => $uid, 'chip_written_at' => now(), 'status' => $status]);

            $message = 'Chip corregido';
            if ($other) {
                $message .= " (antes tenía grabada {$other->public_id})";
            }
            if ($by) {
                $message .= " por {$by}";
            }
            $this->event($message);

            return $other?->public_id;
        });
    }

    // Cuándo termina la prueba gratis de esta tarjeta.
    // Si el admin la reinició después de activarla, cuenta desde el reinicio.
    public function trialEndsAt(): ?Carbon
    {
        $start = $this->activated_at;
        if ($this->trial_restarted_at && (! $this->activated_at || $this->trial_restarted_at->gt($this->activated_at))) {
            $start = $this->trial_restarted_at;
        }

        return Account::trialEnd($start);
    }

    // "Reiniciar 30 días" (admin). Si tiene cuenta, se reinicia la de la cuenta; si no, la de la tarjeta.
    public function restartTrial(?string $by = null): void
    {
        if ($this->account_id) {
            $account = Account::find($this->account_id);
            if ($account) {
                $account->restartTrial($by);

                return;
            }
        }

        $this->update(['trial_restarted_at' => now()->ceilSecond()]);
        $this->event('Prueba de 30 días reiniciada'.($by ? " por $by" : ''));
    }

    // En pausa = se acabó la prueba gratis y el negocio no se registró.
    // Sin cuenta: a los 30 días de activada. Con cuenta: lo decide Account::paused().
    public function paused(): bool
    {
        if ($this->status !== 'Activa') {
            return false;
        }

        if ($this->account_id) {
            return (bool) Account::find($this->account_id)?->paused();
        }

        $end = $this->trialEndsAt();

        return $end !== null && now()->gt($end);
    }

    // "Eliminar este negocio" (admin): guarda una copia, borra los datos del negocio y la cuenta,
    // y la deja Disponible con su misma clave, plan, chip y vendedor, lista para activarse otra vez.
    public function removeBusiness(?int $userId): void
    {
        DB::transaction(function () use ($userId) {
            CardSnapshot::take($this, 'Eliminar negocio', $userId);

            $this->update([
                'name' => null,
                'business' => null,
                'category' => null,
                'page_id' => null,
                'destination' => null,
                'destination_url' => null,
                'place_id' => null,
                'wifi_network_id' => null,
                'wifi_ssid' => null,
                'wifi_password' => null,
                'account_id' => null,
                'status' => 'Disponible',
                'activated_at' => null,
            ]);
            $this->event('Negocio eliminado (lista para activarse de nuevo con su clave)');
        });
    }

    // "Quitar cliente" (admin): la tarjeta deja de ser de su cuenta pero conserva todo lo demás.
    // El nuevo dueño la agrega con su ID y su clave.
    // Si otras tarjetas de esa cuenta usan la misma mini web, esta se lleva una copia para no tocar la del cliente anterior.
    // Las placas WiFi ligadas a esta tarjeta se van con ella.
    public function removeClient(?int $userId): void
    {
        if (! $this->account_id) {
            throw ValidationException::withMessages(['card' => 'Esta tarjeta no tiene cliente.']);
        }

        DB::transaction(function () use ($userId) {
            $accountId = $this->account_id;
            $plates = self::where('linked_card_id', $this->id)->where('product', 'Placa')->get();

            foreach ([$this, ...$plates] as $card) {
                CardSnapshot::take($card, 'Quitar cliente', $userId);

                $changes = ['account_id' => null];

                // El WiFi guardado en la cuenta se copia a la tarjeta, para que siga funcionando sin la cuenta.
                if ($card->wifi_network_id) {
                    $wifi = $card->wifi();
                    if ($wifi) {
                        $changes['wifi_network_id'] = null;
                        $changes['wifi_ssid'] = $wifi['ssid'];
                        $changes['wifi_password'] = $wifi['password'];
                    }
                }

                $card->update($changes);
            }

            $page = $this->page_id ? Page::find($this->page_id) : null;
            if ($page && (int) $page->account_id === (int) $accountId) {
                $isShared = self::where('page_id', $page->id)->where('account_id', $accountId)->exists();
                if ($isShared) {
                    $copy = $page->replicate();
                    $copy->account_id = null;
                    $copy->save();
                    $this->update(['page_id' => $copy->id]);
                } else {
                    $page->update(['account_id' => null]);
                }
            }

            $this->event('Datos del cliente borrados: queda libre, se agrega con su ID y clave');
        });
    }

    // Regresa la tarjeta a la última copia guardada. Si ya es de otra cuenta, no la toca.
    public function restoreLatest(): void
    {
        $snapshot = CardSnapshot::latestFor($this->id);
        if (! $snapshot) {
            throw ValidationException::withMessages(['card' => 'No hay una copia para restaurar.']);
        }

        $data = $snapshot->data;
        if ($this->account_id && $data['account_id'] && (int) $this->account_id !== (int) $data['account_id']) {
            throw ValidationException::withMessages(['card' => 'Esta tarjeta ya es de otra cuenta. No se restaura para no mezclar información.']);
        }

        // Si la página ya no existe, no la ligo.
        if ($data['page_id'] && ! Page::whereKey($data['page_id'])->exists()) {
            $data['page_id'] = null;
        }

        DB::transaction(function () use ($data, $snapshot) {
            // Uso DB::table para guardar los valores tal cual (la clave del WiFi ya viene cifrada).
            DB::table('cards')->where('id', $this->id)->update([
                ...$data,
                'content_changed_at' => now(),
                'updated_at' => now(),
            ]);
            $snapshot->update(['restored_at' => now()]);
            $this->event('Restaurada la versión anterior');
        });
    }

    // Agrega una línea al historial de la tarjeta.
    public function event(string $label): void
    {
        CardEvent::create(['card_id' => $this->id, 'label' => $label]);
    }

    // Escaneos que ve el dueño actual. Los de antes de que se reiniciara la tarjeta no cuentan.
    public static function ownerScans(array $ids)
    {
        return Scan::whereIn('scans.card_id', $ids)
            ->join('cards', 'cards.id', '=', 'scans.card_id')
            ->where(function ($query) {
                $query->whereNull('cards.reset_at')->orWhereColumn('scans.created_at', '>=', 'cards.reset_at');
            });
    }

    // Escaneos de hoy, del mes y en total de cada tarjeta. Con $owner = true, solo los del dueño actual.
    public static function stats(array $ids, bool $owner = false): Collection
    {
        $query = $owner ? self::ownerScans($ids) : Scan::whereIn('scans.card_id', $ids);
        $monthStart = now()->startOfMonth();
        $todayStart = now()->startOfDay();

        return $query
            ->selectRaw(
                'scans.card_id as card_id, COUNT(*) as total, SUM(scans.created_at >= ?) as month, SUM(scans.created_at >= ?) as today',
                [$monthStart, $todayStart]
            )
            ->groupBy('scans.card_id')
            ->get()
            ->keyBy('card_id');
    }

    public function hasNfc(): bool
    {
        return $this->chip !== self::NO_NFC;
    }

    // Lista para venderse: si lleva chip, ya está grabado. Si es solo QR, no hay nada que grabar.
    public function isReady(): bool
    {
        return ! $this->hasNfc() || (bool) $this->uid;
    }

    private static function interactions($stat): array
    {
        return [
            'today' => (int) ($stat->today ?? 0),
            'month' => (int) ($stat->month ?? 0),
            'total' => (int) ($stat->total ?? 0),
        ];
    }

    // Datos completos de la tarjeta para el admin. Con $history = true trae también dueño, prueba, vendedor e historial.
    public function toApi(?Collection $stats = null, bool $history = false): array
    {
        $stats = $stats ?? self::stats([$this->id]);
        $wifi = $this->wifi();

        $data = [
            'id' => $this->id,
            'publicId' => $this->public_id,
            'activationCode' => $this->activation_code,
            'product' => $this->product,
            'chip' => $this->chip,
            'plan' => $this->plan,
            'lockedDestination' => $this->locked_destination,
            'uid' => $this->uid,
            'nfc' => $this->hasNfc(),
            'lot' => $this->lot_id,
            'status' => $this->status,
            'accountId' => $this->account_id,
            'orderId' => $this->order_id ? '#'.$this->order_id : null,
            'name' => $this->name,
            'business' => $this->business,
            'category' => $this->category,
            'pageId' => $this->page_id,
            'destination' => $this->destination,
            'destinationUrl' => $this->destination_url,
            'wifiSsid' => $wifi['ssid'] ?? null,
            'plateQr' => $this->plateQr(),
            'wifiNetworkId' => $this->wifi_network_id,
            'blockedReason' => $this->blocked_reason,
            'chipStale' => $this->chipStale(),
            'chipWrittenAt' => $this->chip_written_at ? Dates::short($this->chip_written_at) : null,
            'canRestore' => CardSnapshot::latestFor($this->id) !== null,
            'interactions' => self::interactions($stats->get($this->id)),
        ];

        if (! $history) {
            return $data;
        }

        $data['chipWifi'] = $this->chipWifi();

        // Dueño de la tarjeta (nombre, correo y WhatsApp), solo si es un cliente.
        $owner = null;
        if ($this->account_id) {
            $userId = Account::whereKey($this->account_id)->value('user_id');
            $user = $userId ? User::find($userId) : null;
            if ($user && $user->role === 'client') {
                $owner = ['name' => $user->name, 'email' => $user->email, 'phone' => $user->phone];
            }
        }
        $data['owner'] = $owner;

        // Prueba de 30 días: la de su cuenta o, si no tiene cuenta, la de la tarjeta.
        if ($this->activated_at) {
            $account = $this->account_id ? Account::find($this->account_id) : null;
            $end = $account ? $account->freeUntil() : $this->trialEndsAt();

            $daysLeft = null;
            if ($end) {
                $daysLeft = max(0, (int) floor(now()->diffInSeconds($end, false) / 86400));
            }

            $data['trial'] = [
                'freeUntil' => $end?->toDateString(),
                'daysLeft' => $daysLeft,
                'paused' => $this->paused(),
                'hasCard' => (bool) $account?->hasPaymentMethod(),
                'ofAccount' => (bool) $account,
            ];
        }

        $vendor = null;
        if ($this->assigned_vendor_id) {
            $vendor = [
                'id' => $this->assigned_vendor_id,
                'name' => (string) User::whereKey($this->assigned_vendor_id)->value('name'),
            ];
        }
        $data['vendor'] = $vendor;

        $events = CardEvent::where('card_id', $this->id)->orderBy('id')->get();
        $data['history'] = [];
        foreach ($events as $event) {
            $data['history'][] = ['label' => $event->label, 'date' => Dates::short($event->created_at)];
        }

        return $data;
    }

    // Lo que ve el cliente: sin código de activación, UID del chip, lote ni pedido.
    public function toClientApi(?Collection $stats = null): array
    {
        $stats = $stats ?? self::stats([$this->id], true);
        $wifi = $this->wifi();

        return [
            'publicId' => $this->public_id,
            'product' => $this->product,
            'status' => $this->status,
            'plan' => $this->plan,
            'lockedDestination' => $this->locked_destination,
            'name' => $this->name,
            'business' => $this->business,
            'destination' => $this->destination,
            'destinationUrl' => $this->destination_url,
            'wifiSsid' => $wifi['ssid'] ?? null,
            'wifiPassword' => $wifi['password'] ?? null,
            'wifiNetworkId' => $this->wifi_network_id,
            'plateQr' => $this->plateQr(),
            'pageId' => $this->page_id,
            'placeId' => $this->place_id,
            'activatedAt' => $this->activated_at ? Dates::short($this->activated_at) : null,
            'trialEndsAt' => $this->trialEndsAt()?->toDateString(),
            'paused' => $this->paused(),
            'interactions' => self::interactions($stats->get($this->id)),
        ];
    }
}
