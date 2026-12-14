<?php

namespace App\Http\Controllers;

use App\Models\Account;
use App\Models\Card;
use App\Models\Feedback;
use App\Models\LoyaltyStamp;
use App\Models\MenuItem;
use App\Models\Page;
use App\Models\PageClick;
use App\Models\RouletteSpin;
use App\Models\Subscription;
use App\Models\User;
use App\Models\WifiNetwork;
use App\Services\InstagramInsights;
use App\Services\LinkGuard;
use App\Services\Loyalty;
use App\Services\Opinions;
use App\Services\PageStats;
use App\Services\ReviewSync;
use App\Services\WhatsApp;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

// Panel del negocio: sus tarjetas, su mini página, opiniones, ruleta y ajustes de la cuenta.
class ClientController extends Controller
{
    const DESTINATIONS = ['Google Reviews', 'Instagram', 'Facebook', 'WhatsApp', 'Sitio web', 'URL personalizada', 'Mini página', 'WiFi'];

    // La cuenta del usuario que hizo la petición (si no existe, se crea).
    private function account(Request $request): Account
    {
        $user = $request->user();

        return Account::firstOrCreate(
            ['user_id' => $user->id],
            ['name' => $user->name, 'email' => $user->email, 'phone' => $user->phone]
        );
    }

    // Busca una tarjeta, pero solo si es de esta cuenta.
    private function myCard(Request $request, string $publicId): Card
    {
        return Card::where('public_id', strtoupper($publicId))
            ->where('account_id', $this->account($request)->id)
            ->firstOrFail();
    }

    // Busca una página, pero solo si es de esta cuenta.
    private function myPage(Request $request, int $id): Page
    {
        return Page::where('id', $id)
            ->where('account_id', $this->account($request)->id)
            ->firstOrFail();
    }

    // Deja solo letras y números en mayúsculas ("tc-00 01" => "TC0001").
    private static function onlyLettersAndNumbers(string $value): string
    {
        return preg_replace('/[^A-Z0-9]/', '', strtoupper($value));
    }

    private function fail(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }

    // ---------- Ajustes de la cuenta ----------

    private function settingsData(Request $request): array
    {
        $user = $request->user()->fresh();
        $account = $this->account($request)->fresh();

        return [
            'profile' => [
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
            ],
            'business' => ['name' => $account->name],
            'notifications' => ['marketing' => (bool) $user->marketing_opt_in],
            'billing' => $account->billingApi(),
            'planStatus' => $account->planStatus(),
            'canManagePayments' => (bool) $account->stripe_customer_id,
            'deletionRequested' => $account->deletion_requested_at?->toDateString(),
        ];
    }

    public function settings(Request $request)
    {
        return $this->settingsData($request);
    }

    // Nombre, correo y WhatsApp. Para cambiar el correo hay que escribir la contraseña.
    public function updateProfile(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:160',
            'phone' => 'required|string|max:30',
            'currentPassword' => 'nullable|string',
        ]);

        $email = strtolower(trim($data['email']));
        $phone = WhatsApp::normalize($data['phone']);
        if (! $phone) {
            $this->fail('phone', 'Escribe un WhatsApp de México de 10 dígitos.');
        }

        if ($email !== $user->email) {
            $password = (string) ($data['currentPassword'] ?? '');
            if (! Hash::check($password, $user->password)) {
                $this->fail('currentPassword', 'Escribe tu contraseña actual para cambiar el correo.');
            }
            if (User::where('email', $email)->where('id', '!=', $user->id)->exists()) {
                $this->fail('email', 'Ese correo ya lo usa otra cuenta.');
            }
        }

        if (User::where('phone', $phone)->where('id', '!=', $user->id)->exists()) {
            $this->fail('phone', 'Ese WhatsApp ya lo usa otra cuenta.');
        }

        $user->update(['name' => trim($data['name']), 'email' => $email, 'phone' => $phone]);
        Account::where('user_id', $user->id)->update(['email' => $email, 'phone' => $phone]);

        return $this->settingsData($request);
    }

    public function updateBusiness(Request $request)
    {
        $data = $request->validate(['name' => 'required|string|max:120']);
        $this->account($request)->update(['name' => trim($data['name'])]);

        return $this->settingsData($request);
    }

    public function updateNotifications(Request $request)
    {
        $data = $request->validate(['marketing' => 'required|boolean']);
        $request->user()->update(['marketing_opt_in' => $data['marketing']]);

        return $this->settingsData($request);
    }

    // La cuenta no se borra al momento (tiene tarjetas y cobros): solo queda marcada para que la revise el admin.
    public function requestDeletion(Request $request)
    {
        $data = $request->validate(['password' => 'required|string']);
        if (! Hash::check($data['password'], $request->user()->password)) {
            $this->fail('password', 'La contraseña no es correcta.');
        }
        $this->account($request)->update(['deletion_requested_at' => now()]);

        return $this->settingsData($request);
    }

    // ---------- Inicio del panel ----------

    public function summary(Request $request)
    {
        $account = $this->account($request);
        $cards = Card::where('account_id', $account->id)->get();
        $cardIds = $cards->pluck('id')->all();
        $stats = Card::stats($cardIds, true);
        $activeCards = $cards->where('status', 'Activa');

        // Tarjetas activas agrupadas por negocio.
        $businesses = [];
        foreach ($activeCards->groupBy(fn ($card) => $card->business ?: $card->name) as $name => $group) {
            $total = 0;
            foreach ($group as $card) {
                $total += (int) ($stats->get($card->id)->total ?? 0);
            }
            $businesses[] = [
                'name' => $name,
                'destination' => $group->first()->destination,
                'cards' => $group->count(),
                'total' => $total,
            ];
        }

        // Escaneos de cada uno de los últimos 7 días.
        $start = now()->startOfDay()->subDays(6);
        $scansPerDay = Card::ownerScans($cardIds)
            ->where('scans.created_at', '>=', $start)
            ->selectRaw('date(scans.created_at) d, COUNT(*) c')
            ->groupBy('d')
            ->pluck('c', 'd');

        $daily = [];
        for ($i = 0; $i <= 6; $i++) {
            $day = $start->copy()->addDays($i)->toDateString();
            $daily[] = ['date' => $day, 'scans' => (int) ($scansPerDay[$day] ?? 0)];
        }

        // Tarjetas que todavía no llevan a ningún lado.
        $unconfigured = $cards->filter(function ($card) {
            return $card->status !== 'Activa'
                && ! $card->destination_url
                && ! $card->page_id
                && ! ($card->wifi()['ssid'] ?? null);
        })->count();

        return [
            'name' => $account->name,
            'plan' => $account->plan,
            'planStatus' => $account->planStatus(),
            'billing' => $account->billingApi(),
            'businessRequested' => (bool) $account->business_requested_at,
            'securityKey' => (bool) $account->security_key_hash,
            'active' => $activeCards->count(),
            'unconfigured' => $unconfigured,
            'today' => $stats->sum('today'),
            'month' => $stats->sum('month'),
            'total' => $stats->sum('total'),
            'daily' => $daily,
            'businesses' => $businesses,
            'modules' => $this->modules($account),
        ];
    }

    // Números del mes de todas sus mini webs: lealtad, menú, opiniones y ruleta.
    // No guardamos cada sello, así que "activos del mes" son los que recibieron su último sello este mes.
    private function modules(Account $account): array
    {
        $pages = Page::where('account_id', $account->id)->get(['id', 'sections', 'loyalty']);
        $pageIds = $pages->pluck('id')->all();
        $monthStart = now()->startOfMonth();

        $menuOn = $pages->contains(fn ($page) => (bool) ($page->sections['menu'] ?? false));
        $rouletteOn = $pages->contains(fn ($page) => (bool) ($page->sections['roulette'] ?? false));
        $loyaltyOn = $pages->contains(fn ($page) => Loyalty::active($page));

        $feedbackThisMonth = Feedback::whereIn('page_id', $pageIds)->where('created_at', '>=', $monthStart);
        $average = (clone $feedbackThisMonth)->avg('rating');

        return [
            'pages' => count($pageIds),
            'loyalty' => [
                'on' => $loyaltyOn,
                'members' => LoyaltyStamp::whereIn('page_id', $pageIds)->whereNotNull('token')->count(),
                'activeMonth' => LoyaltyStamp::whereIn('page_id', $pageIds)->where('last_stamp_at', '>=', $monthStart)->count(),
                'rewards' => (int) LoyaltyStamp::whereIn('page_id', $pageIds)->sum('rewards'),
            ],
            'menu' => [
                'on' => $menuOn,
                'items' => MenuItem::whereIn('page_id', $pageIds)->count(),
                'views' => PageClick::whereIn('page_id', $pageIds)
                    ->where('target', 'menu')
                    ->where('created_at', '>=', $monthStart)
                    ->count(),
            ],
            'opinions' => [
                'month' => (clone $feedbackThisMonth)->count(),
                'avg' => $average ? round((float) $average, 1) : null,
            ],
            'roulette' => [
                'on' => $rouletteOn,
                'spins' => RouletteSpin::whereIn('page_id', $pageIds)->where('created_at', '>=', $monthStart)->count(),
            ],
        ];
    }

    // ---------- Tarjetas ----------

    public function cards(Request $request)
    {
        $cards = Card::where('account_id', $this->account($request)->id)
            ->orderByDesc('activated_at')
            ->orderBy('id')
            ->get();
        $stats = Card::stats($cards->pluck('id')->all(), true);

        return $cards->map(fn ($card) => $card->toClientApi($stats))->values();
    }

    public function card(Request $request, string $publicId)
    {
        $card = $this->myCard($request, $publicId);

        // Escaneos de los últimos 14 días.
        $start = now()->startOfDay()->subDays(13);
        $scansPerDay = Card::ownerScans([$card->id])
            ->where('scans.created_at', '>=', $start)
            ->selectRaw('date(scans.created_at) d, COUNT(*) c')
            ->groupBy('d')
            ->pluck('c', 'd');

        $daily = [];
        for ($i = 0; $i <= 13; $i++) {
            $day = $start->copy()->addDays($i)->toDateString();
            $daily[] = (int) ($scansPerDay[$day] ?? 0);
        }

        return [...$card->toClientApi(), 'daily' => $daily];
    }

    // Algunas tarjetas solo se pueden usar para lo que se compró (por ejemplo, solo mini página o WiFi).
    private function checkDestinationAllowed(Card $card, ?string $destination): void
    {
        $allowed = $card->allowedDestinations();
        if ($allowed === null || $destination === null || in_array($destination, $allowed, true)) {
            return;
        }
        $this->fail('destination', 'Esta ClipCard incluye solo la mini página o el WiFi directo. Para cambiarlo, contáctanos.');
    }

    // Liga una tarjeta a la cuenta con el código que viene en el empaque. La serie es opcional.
    public function claim(Request $request)
    {
        $data = $request->validate([
            'serial' => 'nullable|string|max:20',
            'code' => 'required|string|max:40',
            'plan' => 'nullable|in:Máster',
        ]);
        $account = $this->account($request);

        // Con el código basta porque es único. Si también mandan la serie, tiene que coincidir.
        $code = self::onlyLettersAndNumbers($data['code']);
        $card = null;
        if ($code !== '') {
            $card = Card::whereRaw("REPLACE(activation_code, '-', '') = ?", [$code])->first();
        }

        $serial = self::onlyLettersAndNumbers($data['serial'] ?? '');
        if ($card && $serial !== '' && $serial !== $card->public_id && $serial !== self::onlyLettersAndNumbers($card->id)) {
            $card = null;
        }
        if (! $card) {
            $this->fail('code', 'El código de activación no es correcto.');
        }

        // Una tarjeta solo puede ser de una cuenta. Bloqueo la fila mientras reviso y la ligo,
        // así si dos personas la activan al mismo tiempo, la segunda ve que ya tiene dueño.
        DB::transaction(function () use (&$card, $account) {
            $card = Card::whereKey($card->id)->lockForUpdate()->firstOrFail();
            $isMine = (int) $card->account_id === (int) $account->id;

            if ($card->account_id && ! $isMine) {
                $card->event('Intento de activarla desde otra cuenta ('.$account->id.'): rechazado');
                $this->fail('serial', 'Esta ClipCard ya está registrada en otra cuenta.');
            }
            if ($card->status === 'Desactivada' && ! $isMine) {
                $this->fail('serial', 'Esta ClipCard no se puede activar. Contáctanos.');
            }
            if ($isMine) {
                return;
            }

            $card->update([
                'account_id' => $account->id,
                'status' => $card->status === 'Activa' ? 'Activa' : 'Asignada',
            ]);
            $card->event('Vinculada a cuenta');

            // Si el vendedor ya le había puesto una mini página o una red WiFi, también pasan a esta cuenta.
            if ($card->page_id) {
                Page::whereKey($card->page_id)->whereNull('account_id')->update(['account_id' => $account->id]);
            }
            if ($card->wifi_ssid) {
                WifiNetwork::remember($account->id, $card->wifi_ssid, $card->wifi_password);
            }

            // Igual con las placas WiFi ligadas a esta tarjeta.
            $plates = Card::where('linked_card_id', $card->id)->whereNull('account_id')->get();
            foreach ($plates as $plate) {
                $plate->update(['account_id' => $account->id]);
            }
        });

        // Si la tarjeta no traía plan, se usa el que eligió el cliente al activarla.
        if (! $card->plan && ! empty($data['plan'])) {
            $card->update(['plan' => $data['plan'], 'locked_destination' => null]);
            $card->event('Plan elegido por el cliente: Clip'.$data['plan']);
        }

        // El plan de la cuenta sube al de la tarjeta, nunca baja.
        $cardRank = Card::PLAN_RANK[$card->plan] ?? 0;
        $accountRank = Card::PLAN_RANK[$account->plan] ?? 1;
        if ($card->plan && $cardRank > $accountRank) {
            $account->update(['plan' => $card->plan]);
            Subscription::where('account_id', $account->id)->update(['plan' => $card->plan]);
        }

        return $card->toClientApi();
    }

    // Primera configuración de la tarjeta: nombre y a dónde lleva. Después queda Activa.
    public function setup(Request $request, string $publicId)
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'destination' => ['required', Rule::in(self::DESTINATIONS)],
            'destinationUrl' => [
                'required_without_all:pageId,wifiSsid,wifiNetworkId',
                'nullable',
                'url',
                'max:2000',
                LinkGuard::rule(LinkGuard::BY_DESTINATION[request('destination')] ?? null),
            ],
            'business' => 'nullable|string|max:160',
            'placeId' => 'nullable|string|max:300',
            'pageId' => 'nullable|integer',
            ...WifiNetwork::cardRules(),
        ]);

        $card = $this->myCard($request, $publicId);
        $hasPage = isset($data['pageId']);
        $this->checkDestinationAllowed($card, $hasPage ? 'Mini página' : $data['destination']);

        $page = null;
        if ($hasPage) {
            $page = $this->myPage($request, (int) $data['pageId']);
        }
        $isWifi = ! $page && $data['destination'] === 'WiFi';

        if ($isWifi) {
            $wifiColumns = WifiNetwork::columns($card->account_id, $data);
        } else {
            $wifiColumns = ['wifi_network_id' => null, 'wifi_ssid' => null, 'wifi_password' => null];
        }

        $card->update([
            'name' => $data['name'],
            'destination' => $page ? 'Mini página' : $data['destination'],
            'destination_url' => ($page || $data['destination'] === 'WiFi') ? null : $data['destinationUrl'],
            ...$wifiColumns,
            'page_id' => $page?->id,
            'business' => $page?->name ?? $data['business'] ?? $card->business,
            'place_id' => $data['placeId'] ?? null,
            'status' => 'Activa',
            'activated_at' => $card->activated_at ?? now(),
        ]);
        $card->event('Activa');

        return $card->toClientApi();
    }

    public function update(Request $request, string $publicId)
    {
        $data = $request->validate([
            'name' => 'nullable|string|max:120',
            'destination' => ['nullable', Rule::in(self::DESTINATIONS)],
            'destinationUrl' => [
                'nullable',
                'url',
                'max:2000',
                LinkGuard::rule(LinkGuard::BY_DESTINATION[request('destination')] ?? null),
            ],
            'business' => 'nullable|string|max:160',
            'placeId' => 'nullable|string|max:300',
            'pageId' => 'nullable|integer',
            'wifiNetworkId' => 'nullable|integer',
            'wifiSsid' => 'nullable|string|max:64',
            'wifiPassword' => 'nullable|string|max:63',
        ]);

        $card = $this->myCard($request, $publicId);
        $this->checkDestinationAllowed($card, isset($data['pageId']) ? 'Mini página' : ($data['destination'] ?? null));

        // Si la tarjeta ya llevaba a algún lado, cambiarla pide la clave de seguridad (si la cuenta tiene una).
        if ($card->destination_url || $card->page_id || $card->wifi()) {
            $this->account($request)->assertSecurityKey($request->header('X-Security-Key'));
        }

        // Con pageId la tarjeta abre la mini página. Con un link directo, deja de usar la página.
        if (isset($data['pageId'])) {
            $page = $this->myPage($request, (int) $data['pageId']);
            $card->update([
                'page_id' => $page->id,
                'destination' => 'Mini página',
                'destination_url' => null,
                'business' => $page->name,
            ]);
        } elseif (! empty($data['destinationUrl'])) {
            $card->update(['page_id' => null]);
        }

        // Solo se actualiza lo que llegó.
        $changes = [
            'name' => $data['name'] ?? null,
            'destination' => $data['destination'] ?? null,
            'destination_url' => $data['destinationUrl'] ?? null,
            'business' => $data['business'] ?? null,
            'place_id' => $data['placeId'] ?? null,
        ];
        $card->update(array_filter($changes, fn ($value) => $value !== null));

        if (! empty($data['wifiNetworkId'])) {
            $card->update(WifiNetwork::columns($card->account_id, $data));
        } elseif (isset($data['wifiSsid']) || isset($data['wifiPassword'])) {
            // Si la tarjeta usa una red guardada, se cambia la red (y con eso todas sus tarjetas).
            // Si es una tarjeta vieja con el WiFi guardado en ella misma, se cambia solo la tarjeta.
            $currentWifi = $card->wifi();
            $ssid = trim($data['wifiSsid'] ?? $currentWifi['ssid'] ?? '');
            if (array_key_exists('wifiPassword', $data)) {
                $password = $data['wifiPassword'];
            } else {
                $password = $currentWifi['password'] ?? null;
            }

            if ($card->wifi_network_id) {
                WifiNetwork::find($card->wifi_network_id)->update(['ssid' => $ssid, 'password' => $password ?: null]);
            } else {
                $card->update(WifiNetwork::columns($card->account_id, ['wifiSsid' => $ssid, 'wifiPassword' => $password]));
            }
        }

        $card->event('Destino actualizado');

        return $card->toClientApi();
    }

    // Pausar o reanudar la tarjeta.
    public function setStatus(Request $request, string $publicId)
    {
        $data = $request->validate(['active' => 'required|boolean']);
        $card = $this->myCard($request, $publicId);

        $hasDestination = $card->destination_url || $card->page_id || $card->wifi();
        if ($data['active'] && ! $hasDestination) {
            $this->fail('active', 'Primero elige a dónde lleva esta ClipCard.');
        }

        $card->update(['status' => $data['active'] ? 'Activa' : 'Desactivada']);
        $card->event($data['active'] ? 'Reanudada por el cliente' : 'Pausada por el cliente');

        return $card->toClientApi();
    }

    // ---------- Ruleta ----------

    // Cuántos giros hubo y quién ganó qué.
    public function rouletteSpins(Request $request, int $id)
    {
        $page = $this->myPage($request, $id);
        $spins = RouletteSpin::where('page_id', $page->id);

        $channelClicks = PageClick::where('page_id', $page->id)
            ->where('target', 'whatsapp_channel')
            ->where('created_at', '>=', now()->startOfMonth())
            ->count();

        $lastWinners = (clone $spins)->whereNotNull('prize')->latest('id')->limit(50)->get();

        return [
            'total' => (clone $spins)->count(),
            'today' => (clone $spins)->where('created_at', '>=', now()->startOfDay())->count(),
            'winners' => (clone $spins)->whereNotNull('prize')->count(),
            'redeemed' => (clone $spins)->whereNotNull('redeemed_at')->count(),
            'channelClicks' => $channelClicks,
            'hasChannel' => ! empty($page->whatsapp_channel['url']),
            'spins' => $lastWinners->map->toApi()->values(),
        ];
    }

    // El negocio marca que ya entregó el premio de un código.
    public function rouletteRedeem(Request $request, int $id)
    {
        $page = $this->myPage($request, $id);
        $data = $request->validate(['code' => 'required|string|max:12']);

        $spin = RouletteSpin::where('page_id', $page->id)
            ->where('code', strtoupper(trim($data['code'])))
            ->first();
        if (! $spin) {
            $this->fail('code', 'Ese código no es de tu ruleta.');
        }

        $error = $spin->redeemError();
        if ($error) {
            $this->fail('code', $error);
        }

        $spin->update(['redeemed_at' => now()]);

        return $spin->toApi();
    }

    // ---------- Redes WiFi guardadas ----------

    public function wifiNetworks(Request $request)
    {
        return WifiNetwork::where('account_id', $this->account($request)->id)
            ->orderBy('ssid')
            ->get()
            ->map->toApi()
            ->values();
    }

    public function createWifiNetwork(Request $request)
    {
        $data = $request->validate(WifiNetwork::rules());
        $network = WifiNetwork::remember($this->account($request)->id, trim($data['ssid']), $data['password'] ?? null);

        return $network->toApi();
    }

    // Al cambiar el nombre o la clave de una red, cambian todas las tarjetas que la usan.
    public function updateWifiNetwork(Request $request, int $id)
    {
        $data = $request->validate(WifiNetwork::rules());
        $network = WifiNetwork::forAccount($this->account($request)->id, $id);
        $network->update(['ssid' => trim($data['ssid']), 'password' => $data['password'] ?? null]);

        return $network->toApi();
    }

    // ---------- Mini página ----------

    // En la demo regresa datos vacíos (no hay conexión con Instagram).
    public function instagram(Request $request, int $id)
    {
        return InstagramInsights::report($this->myPage($request, $id));
    }

    // Sube el menú del negocio (PDF o foto) y regresa su enlace.
    public function upload(Request $request)
    {
        $data = $request->validate(['file' => 'required|file|mimes:pdf,jpg,jpeg,png,webp|max:8192']);

        return ['url' => Page::storeUpload($data['file'])];
    }

    public function pages(Request $request)
    {
        return Page::where('account_id', $this->account($request)->id)
            ->orderBy('id')
            ->get()
            ->map->toApi()
            ->values();
    }

    public function createPage(Request $request)
    {
        $data = $request->validate(Page::rules(), Page::messages());

        $page = Page::create([
            ...Page::fromInput($data),
            'account_id' => $this->account($request)->id,
        ]);
        $page->rememberWifi();
        $page->syncGoogleIdentity();

        return $page->toApi();
    }

    public function updatePage(Request $request, int $id)
    {
        $data = $request->validate(Page::rules(), Page::messages());
        $page = $this->myPage($request, $id);

        // Si alguna tarjeta activa ya muestra esta página, cambiarla pide la clave de seguridad.
        if (Card::where('page_id', $page->id)->where('status', 'Activa')->exists()) {
            $this->account($request)->assertSecurityKey($request->header('X-Security-Key'));
        }

        $placeIdBefore = $page->googlePlaceId();
        $page->update(Page::fromInput($data));
        $page->rememberWifi();
        $page->syncGoogleIdentity($placeIdBefore);

        // Las tarjetas que usan la página toman el nuevo nombre del negocio.
        Card::where('page_id', $page->id)->update(['business' => $page->name]);

        return $page->fresh()->toApi();
    }

    // ---------- Opiniones y estadísticas ----------

    // Opiniones de la encuesta de todas las páginas de la cuenta.
    public function feedback(Request $request)
    {
        $pages = Page::where('account_id', $this->account($request)->id)->get();
        $pageIds = $pages->pluck('id');

        // Opiniones malas (3 estrellas o menos) que se quedaron con nosotros y no fueron a Google.
        $recovered = Feedback::whereIn('page_id', $pageIds)
            ->where('rating', '<=', 3)
            ->where('to_google', false)
            ->selectRaw('page_id, count(*) n')
            ->groupBy('page_id')
            ->pluck('n', 'page_id');

        // Datos de cada negocio para el selector de lugares.
        $pagesData = [];
        foreach ($pages as $page) {
            $pagesData[] = [
                'id' => $page->id,
                'name' => $page->name,
                'googleTitle' => $page->google_title,
                'googleConnected' => (bool) $page->googlePlaceId(),
                'address' => self::shortAddress($page->google_address),
                'photo' => $page->photo_url,
                'rating' => $page->google_rating !== null ? (float) $page->google_rating : null,
                'count' => $page->google_review_count,
                'recovered' => (int) ($recovered[$page->id] ?? 0),
            ];
        }

        return [...Feedback::report($pageIds->all()), 'pages' => $pagesData];
    }

    // Recorta la dirección de Google a "colonia, ciudad".
    // Ejemplo: "Carr. Tequisquiapan 546 #11, Centro, 76750 Tequisquiapan, Qro., México" => "Centro, Tequisquiapan"
    private static function shortAddress(?string $address): ?string
    {
        if (! $address) {
            return null;
        }

        $parts = [];
        foreach (explode(',', $address) as $part) {
            $part = trim($part);
            // Quito el país y las abreviaturas de estado ("Qro.").
            if ($part === '' || preg_match('/^(México|Mexico|[A-Z][a-z]{0,4}\.)$/u', $part)) {
                continue;
            }
            // Quito el código postal del inicio.
            $parts[] = trim(preg_replace('/^\d{5}\s*/', '', $part));
        }

        return implode(', ', array_slice($parts, -2)) ?: null;
    }

    // Reseñas de Google de la página. Se pueden filtrar por estrellas (13 = de 1 a 3).
    public function googleReviews(Request $request, int $id)
    {
        $data = $request->validate(['stars' => 'nullable|integer|in:1,2,3,4,5,13']);

        return ReviewSync::forPage($this->myPage($request, $id), $data['stars'] ?? null);
    }

    // Opiniones de Google y de la encuesta juntas en una sola lista.
    public function opinions(Request $request, int $id)
    {
        $data = $request->validate(['filter' => 'nullable|in:'.implode(',', Opinions::FILTERS)]);

        return Opinions::feed($this->myPage($request, $id), $data['filter'] ?? 'all');
    }

    // Qué botones de la mini web usaron sus clientes en la última semana o mes.
    public function clicks(Request $request, int $id)
    {
        $data = $request->validate(['range' => 'nullable|in:week,month']);

        return PageStats::clicks($this->myPage($request, $id), $data['range'] ?? 'week');
    }

    // Datos del reporte del mes. El PDF y el Excel se arman en el navegador.
    public function report(Request $request, int $id)
    {
        $data = $request->validate(['month' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/']]);

        return PageStats::month($this->myPage($request, $id), $data['month']);
    }
}
