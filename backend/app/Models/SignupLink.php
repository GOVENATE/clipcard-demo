<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

// Liga de registro: un link con el nombre y logo del negocio para que el dueño
// cree su cuenta y quede ligado a su negocio sin escribir el ID ni la clave de la tarjeta.
class SignupLink extends Model
{
    protected $guarded = [];

    protected $casts = [
        'expires_at' => 'datetime',
        'used_at' => 'datetime',
    ];

    // Días que dura una liga.
    const DAYS = 30;

    // Crea la liga de una cuenta o de una tarjeta. Si ya hay una vigente, reusa esa.
    public static function for(?Account $account, ?Card $card, ?int $createdBy): self
    {
        $query = self::whereNull('used_at')->where('expires_at', '>', now()->addDay());
        if ($account) {
            $query->where('account_id', $account->id);
            $page = Page::where('account_id', $account->id)->orderBy('id')->first();
        } else {
            $query->where('card_id', $card->id);
            $page = $card->page_id ? Page::find($card->page_id) : null;
        }

        // Nombre del negocio: el de la página o, si no hay, el de la cuenta o la tarjeta.
        if ($page?->name) {
            $business = $page->name;
        } elseif ($account) {
            $business = (($account->businesses ?? [])[0] ?? null) ?: $account->name;
        } else {
            $business = $card->business ?: $card->name ?: 'tu negocio';
        }

        $logo = $page?->photo_url ?: $page?->google_logo_url;

        $link = $query->latest('id')->first();
        if ($link) {
            $link->update(['business' => $business, 'logo_url' => $logo]);

            return $link;
        }

        return self::create([
            'token' => Str::random(24),
            'account_id' => $account?->id,
            'card_id' => $account ? null : $card->id,
            'business' => $business,
            'logo_url' => $logo,
            'created_by' => $createdBy,
            'expires_at' => now()->addDays(self::DAYS),
        ]);
    }

    // La liga si existe, no se ha usado y no ha vencido. Si no, null.
    public static function valid(string $token): ?self
    {
        $link = self::where('token', $token)->first();
        if (! $link || $link->used_at) {
            return null;
        }
        if ($link->expires_at && ! $link->expires_at->isFuture()) {
            return null;
        }

        return $link;
    }

    public function url(): string
    {
        return config('clipcard.app_url').'/registro/'.$this->token;
    }

    public function toApi(): array
    {
        $account = $this->account_id ? Account::find($this->account_id) : null;
        $owner = $account?->user_id ? User::find($account->user_id) : null;

        // Si no hay usuario, muestro el nombre de la cuenta (solo si es distinto al del negocio).
        $ownerName = $owner?->name;
        if ($ownerName === null && $account?->name !== $this->business) {
            $ownerName = $account?->name;
        }

        return [
            'url' => $this->url(),
            'token' => $this->token,
            'business' => $this->business,
            'logo' => $this->logo_url,
            'expiresAt' => $this->expires_at?->toDateString(),
            'ownerName' => $ownerName,
            'email' => $account?->email,
            'phone' => $account?->phone,
            'hasUser' => (bool) $owner,
        ];
    }

    // Se usa al registrarse con la liga:
    // - Liga de cuenta: el nuevo usuario se vuelve dueño de esa cuenta (si todavía no tiene dueño).
    // - Liga de tarjeta: la tarjeta, su página, su WiFi y sus placas pasan a la cuenta nueva.
    public function redeem(User $user, Account $newAccount): Account
    {
        return DB::transaction(function () use ($user, $newAccount) {
            $link = self::whereKey($this->id)->lockForUpdate()->first();
            if (! $link || $link->used_at) {
                throw ValidationException::withMessages(['token' => 'Esta liga ya se usó. Pide una nueva.']);
            }

            $account = $newAccount;

            if ($link->account_id) {
                $target = Account::find($link->account_id);
                if ($target && ! $target->user_id) {
                    $target->update([
                        'user_id' => $user->id,
                        'email' => $user->email,
                        'phone' => $target->phone ?: $user->phone,
                    ]);
                    // Ya no se necesita la cuenta que se creó al registrarse.
                    $newAccount->delete();
                    $account = $target;
                }
            } elseif ($link->card_id) {
                $card = Card::whereKey($link->card_id)->lockForUpdate()->first();
                if ($card && ! $card->account_id) {
                    $this->moveCardToAccount($card, $account, $link);
                }
            }

            $link->update(['used_at' => now()]);

            return $account;
        });
    }

    private function moveCardToAccount(Card $card, Account $account, self $link): void
    {
        $card->update([
            'account_id' => $account->id,
            'status' => $card->status === 'Activa' ? 'Activa' : 'Asignada',
        ]);
        $card->event('Vinculada con liga de cliente');

        if ($card->page_id) {
            Page::whereKey($card->page_id)->whereNull('account_id')->update(['account_id' => $account->id]);
        }
        if ($card->wifi_ssid) {
            WifiNetwork::remember($account->id, $card->wifi_ssid, $card->wifi_password);
        }

        $plates = Card::where('linked_card_id', $card->id)->whereNull('account_id')->get();
        foreach ($plates as $plate) {
            $plate->update(['account_id' => $account->id]);
        }

        // El plan de la cuenta sube al de la tarjeta, nunca baja.
        $cardRank = Card::PLAN_RANK[$card->plan] ?? 0;
        $accountRank = Card::PLAN_RANK[$account->plan] ?? 1;
        if ($card->plan && $cardRank > $accountRank) {
            $account->update(['plan' => $card->plan]);
        }

        $account->update(['name' => $link->business, 'country' => $card->country ?? 'MX']);
    }
}
