<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

// Red WiFi guardada en la cuenta. Se elige en cada tarjeta y, si cambia su clave,
// todas las tarjetas que la usan se actualizan solas.
class WifiNetwork extends Model
{
    protected $guarded = [];

    protected $casts = ['password' => 'encrypted'];

    public static function rules(): array
    {
        return [
            'ssid' => 'required|string|max:64',
            'password' => 'nullable|string|max:63',
        ];
    }

    public function toApi(bool $withPassword = true): array
    {
        $data = [
            'id' => $this->id,
            'ssid' => $this->ssid,
            'hasPassword' => (bool) $this->password,
            'cards' => Card::where('wifi_network_id', $this->id)->count(),
        ];

        if ($withPassword) {
            $data['password'] = $this->password;
        }

        return $data;
    }

    // Busca una red por id, pero solo si es de esa cuenta.
    public static function forAccount(?int $accountId, int $id): self
    {
        $network = self::find($id);
        if (! $network || $network->account_id !== $accountId) {
            throw ValidationException::withMessages(['wifiNetworkId' => 'Esa red WiFi no es de esta cuenta.']);
        }

        return $network;
    }

    // Guarda una red escrita a mano. Si ya existe una con ese nombre, solo actualiza la clave.
    public static function remember(?int $accountId, string $ssid, ?string $password): self
    {
        $network = self::where('account_id', $accountId)->where('ssid', $ssid)->first();
        if (! $network) {
            $network = new self(['account_id' => $accountId, 'ssid' => $ssid]);
        }

        $network->password = $password;
        $network->save();

        return $network;
    }

    // Reglas del WiFi de una tarjeta: elegir una red guardada o escribir una nueva.
    // El nombre de la red solo es obligatorio si el destino es WiFi y no eligieron una guardada.
    public static function cardRules(): array
    {
        $ssidRequired = Rule::requiredIf(function () {
            return request('destination') === 'WiFi' && ! request('wifiNetworkId');
        });

        return [
            'wifiNetworkId' => 'nullable|integer',
            'wifiSsid' => [$ssidRequired, 'nullable', 'string', 'max:64'],
            'wifiPassword' => 'nullable|string|max:63',
        ];
    }

    // Columnas de la tarjeta para su WiFi.
    // - Si eligieron una red guardada, la tarjeta solo apunta a ella.
    // - Si la escribieron a mano, se guarda en la tarjeta y también en la cuenta, para elegirla la próxima vez.
    public static function columns(?int $accountId, array $data): array
    {
        if (! empty($data['wifiNetworkId'])) {
            $network = self::forAccount($accountId, (int) $data['wifiNetworkId']);

            return ['wifi_network_id' => $network->id, 'wifi_ssid' => null, 'wifi_password' => null];
        }

        $ssid = trim($data['wifiSsid'] ?? '');
        if ($ssid === '') {
            return ['wifi_network_id' => null, 'wifi_ssid' => null, 'wifi_password' => null];
        }

        $password = $data['wifiPassword'] ?? null;
        self::remember($accountId, $ssid, $password);

        return ['wifi_network_id' => null, 'wifi_ssid' => $ssid, 'wifi_password' => $password];
    }
}
