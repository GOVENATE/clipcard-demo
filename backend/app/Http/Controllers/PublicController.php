<?php

namespace App\Http\Controllers;

use App\Models\Card;
use App\Models\Feedback;
use App\Models\LoyaltyStamp;
use App\Models\Page;
use App\Models\PageClick;
use App\Models\RouletteSpin;
use App\Models\Scan;
use App\Services\AiGuard;
use App\Services\GooglePlaces;
use App\Services\Loyalty;
use App\Services\Menu;
use App\Services\MenuAssistant;
use App\Services\WhatsApp;
use App\Support\Files;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;

// Lo que ve el cliente del negocio al escanear la tarjeta (no necesita cuenta).
class PublicController extends Controller
{
    const ASSISTANT_DOWN = 'El asistente no está disponible ahorita. Intenta de nuevo o pregunta al personal.';

    // Registra el escaneo y dice qué mostrar: la mini página, el WiFi o el link directo.
    // Con $track = false no se cuenta el escaneo (para no contarlo dos veces).
    public static function resolve(string $publicId, ?string $src, bool $track = true): array
    {
        $card = Card::where('public_id', strtoupper($publicId))->first();
        if (! $card) {
            return ['kind' => 'notfound'];
        }

        $page = null;
        if ($card->page_id) {
            $page = Page::find($card->page_id);
        }

        // Bloqueada por nosotros (por ejemplo, alguien reportó el link).
        if ($card->blocked_reason || $page?->blocked_at) {
            return ['kind' => 'blocked'];
        }

        // Se acabaron los 30 días gratis y el negocio no se registró.
        if ($card->paused()) {
            return [
                'kind' => 'inactive',
                'card' => [
                    'id' => $card->id,
                    'publicId' => $card->public_id,
                    'status' => 'Pausada',
                    'hasOwner' => (bool) $card->account_id,
                ],
            ];
        }

        $hasDestination = $page || $card->destination_url || $card->wifi();
        if ($card->status !== 'Activa' || ! $hasDestination) {
            return [
                'kind' => 'inactive',
                'card' => ['id' => $card->id, 'publicId' => $card->public_id, 'status' => $card->status],
            ];
        }

        // Las pruebas desde el panel (?src=prueba) no cuentan.
        if ($track && $src !== 'prueba') {
            Scan::create([
                'card_id' => $card->id,
                'src' => $src === 'nfc' ? 'nfc' : 'qr',
                'destination' => $page ? 'Mini página' : $card->destination,
                'created_at' => now(),
            ]);
        }

        if ($page) {
            // La placa "Juega y Gana!" abre solo la ruleta.
            return [
                'kind' => 'page',
                'publicId' => $card->public_id,
                'page' => $page->toPublicApi(),
                'mode' => $card->product === 'Ruleta' ? 'roulette' : 'full',
            ];
        }

        if (! $card->destination_url) {
            $wifi = $card->wifi();

            return ['kind' => 'wifi', 'ssid' => $wifi['ssid'], 'password' => $wifi['password']];
        }

        return ['kind' => 'redirect', 'url' => $card->destination_url];
    }

    // Lo que necesita la pantalla /activar para mostrar una tarjeta que aún no se activa.
    public function activation(string $publicId)
    {
        $card = Card::where('public_id', strtoupper($publicId))->first();
        if (! $card || $card->status === 'Activa' || $card->status === 'Desactivada') {
            return ['found' => false];
        }

        return ['found' => true, 'plan' => $card->plan, 'lockedDestination' => null];
    }

    public function scan(Request $request, string $publicId)
    {
        $track = $request->query('t') !== '0';
        $result = self::resolve($publicId, $request->query('src'), $track);

        // no-store: que ni el navegador ni un proxy guarden la respuesta, así siempre se ve lo más nuevo.
        return response()->json($result)->header('Cache-Control', 'no-store, max-age=0');
    }

    public function redirect(Request $request, string $publicId)
    {
        $result = self::resolve($publicId, $request->query('src'));

        if ($result['kind'] === 'redirect') {
            return redirect()->away($result['url'], 302)->header('Cache-Control', 'no-store');
        }

        // Lo demás (mini página, WiFi, tarjeta sin activar...) lo muestra el frontend.
        // El escaneo ya se contó aquí, por eso mando t=0.
        $src = $request->query('src') === 'nfc' ? 'nfc' : 'qr';
        $url = config('clipcard.app_url').'/r/'.strtoupper($publicId).'?src='.$src.'&t=0';

        return redirect()->away($url, 302)->header('Cache-Control', 'no-store');
    }

    // Busca la tarjeta activa que tiene mini página.
    private function activeCardWithPage(string $publicId): Card
    {
        return Card::where('public_id', strtoupper($publicId))
            ->where('status', 'Activa')
            ->whereNotNull('page_id')
            ->firstOrFail();
    }

    // Encuesta "¿Cómo estuvo tu servicio?".
    public function feedback(Request $request, string $publicId)
    {
        $data = $request->validate([
            'rating' => 'required|integer|between:1,5',
            'comment' => 'nullable|string|max:2000',
            'contact' => 'nullable|string|max:160',
            'toGoogle' => 'nullable|boolean',
        ]);

        $card = $this->activeCardWithPage($publicId);
        $page = Page::findOrFail($card->page_id);

        Feedback::create([
            'page_id' => $page->id,
            'card_id' => $card->id,
            'rating' => $data['rating'],
            'comment' => $data['comment'] ?? null,
            'contact' => $data['contact'] ?? null,
            'to_google' => (bool) ($data['toGoogle'] ?? false),
        ]);

        return ['ok' => true, 'googleUrl' => $page->google_review_url];
    }

    // Clic en un botón de la mini web (redes, menú, WiFi...).
    // El navegador lo manda con sendBeacon en texto plano, por eso leo el body a mano.
    public function click(Request $request, string $publicId)
    {
        $body = json_decode($request->getContent() ?: '{}', true);

        if (is_array($body)) {
            $target = (string) ($body['target'] ?? $request->input('target', ''));
            $isTest = ! empty($body['test']);
        } else {
            $target = (string) $request->input('target', '');
            $isTest = false;
        }

        // Las pruebas y los botones que no conocemos no se guardan.
        if ($isTest || ! array_key_exists($target, PageClick::LABELS)) {
            return response()->noContent();
        }

        $card = Card::where('public_id', strtoupper($publicId))
            ->where('status', 'Activa')
            ->whereNotNull('page_id')
            ->first();

        if ($card && ! $card->blocked_reason) {
            PageClick::create([
                'page_id' => $card->page_id,
                'card_id' => $card->id,
                'target' => $target,
                'created_at' => now(),
            ]);
        }

        return response()->noContent();
    }

    // ---------- Menú ----------

    // La página de la tarjeta, solo si tiene el menú encendido.
    private function menuPage(string $publicId): Page
    {
        $card = $this->activeCardWithPage($publicId);
        $page = Page::findOrFail($card->page_id);

        $menuOn = $page->sections['menu'] ?? false;
        if ($card->blocked_reason || $page->blocked_at || $card->paused() || ! $menuOn) {
            abort(404);
        }

        return $page;
    }

    public function menu(string $publicId)
    {
        $page = $this->menuPage($publicId);
        $public = $page->toPublicApi();

        $data = [
            'name' => $page->name,
            'category' => $page->category,
            'photo' => $public['photo'],
            'cover' => $public['cover'],
            'theme' => $public['theme'],
            'rating' => $page->google_rating ? (float) $page->google_rating : null,
            'reviewCount' => $page->google_review_count ? (int) $page->google_review_count : null,
            'reviewUrl' => $public['reviews']['googleUrl'] ?? null,
            'promos' => $public['promos'] ?? [],
            'fileUrl' => $page->menu['url'] ?? null,
            'ai' => MenuAssistant::enabled($page),
            ...Menu::get($page, true),
        ];

        return response()->json($data)->header('Cache-Control', 'no-store, max-age=0');
    }

    // Asistente del menú: el cliente pregunta y solo se contesta con lo que hay en el menú.
    // Las protecciones contra abusos están en AiGuard.
    public function menuAsk(Request $request, string $publicId)
    {
        $page = $this->menuPage($publicId);
        if (! MenuAssistant::enabled($page)) {
            abort(404);
        }

        $data = $request->validate([
            'messages' => 'required|array|min:1|max:12',
            'messages.*.role' => 'required|in:user,assistant',
            'messages.*.content' => 'required|string|max:4000',
            'messages.*.sig' => 'nullable|string|max:64',
        ]);

        $messages = [];
        foreach ($data['messages'] as $message) {
            if ($message['role'] === 'user') {
                // Lo que escribe el cliente: limpio y de máximo 400 caracteres.
                $text = AiGuard::clean($message['content']);
                if (mb_strlen($text) > 400) {
                    return response()->json(['message' => 'Tu pregunta es muy larga. Escríbela más corta, por favor.'], 422);
                }
                if ($text !== '') {
                    $messages[] = ['role' => 'user', 'content' => $text];
                }
            } elseif (AiGuard::verify($page->id, $message['content'], $message['sig'] ?? null)) {
                // Solo acepto respuestas que de verdad dio el asistente (van firmadas).
                $messages[] = ['role' => 'assistant', 'content' => mb_substr($message['content'], 0, 1200)];
            }
        }

        if (! $messages || end($messages)['role'] !== 'user') {
            abort(422);
        }

        // Límite por día por persona y por negocio, para que nadie se acabe la cuota.
        $personKey = 'menuAsk:ip:'.$page->id.':'.$request->ip();
        $businessKey = 'menuAsk:page:'.$page->id;
        $perPerson = (int) config('services.openai.daily_per_person', 60);
        $perBusiness = (int) config('services.openai.daily_per_business', 800);

        if (RateLimiter::tooManyAttempts($personKey, $perPerson) || RateLimiter::tooManyAttempts($businessKey, $perBusiness)) {
            return response()->json(['message' => self::ASSISTANT_DOWN], 429);
        }
        RateLimiter::hit($personKey, 86400);

        // Si se nota que intentan manipular a la IA, contesto algo fijo sin llamarla.
        $lastQuestion = end($messages)['content'];
        $answer = AiGuard::screen($lastQuestion);

        if ($answer === null) {
            RateLimiter::hit($businessKey, 86400);
            try {
                $promos = $page->toPublicApi()['promos'] ?? [];
                $answer = MenuAssistant::ask($page, $messages, $promos);
            } catch (\Throwable $e) {
                report($e);

                return response()->json(['message' => self::ASSISTANT_DOWN], 502);
            }
        }

        return ['answer' => $answer, 'sig' => AiGuard::sign($page->id, $answer)];
    }

    // ---------- Ruleta ----------

    private function roulettePage(string $publicId): Page
    {
        $card = $this->activeCardWithPage($publicId);
        $page = Page::findOrFail($card->page_id);

        $rouletteOn = $page->sections['roulette'] ?? false;
        if (! $rouletteOn || count(RouletteSpin::slices($page)) === 0) {
            abort(404);
        }

        return $page;
    }

    // La fecha en texto para el frontend. Un año 9999 significa "nunca" (ruleta de una sola vez).
    private static function nextSpinText($nextAt): ?string
    {
        if ($nextAt && $nextAt->year < 9999) {
            return $nextAt->toIso8601String();
        }

        return null;
    }

    // Si este celular ya puede girar y qué ganó la última vez.
    public function roulette(Request $request, string $publicId)
    {
        $data = $request->validate(['device' => 'required|string|min:8|max:64']);
        $page = $this->roulettePage($publicId);

        $nextAt = RouletteSpin::nextAt($page, $data['device']);
        $lastSpin = RouletteSpin::where('page_id', $page->id)
            ->where('device', $data['device'])
            ->latest('id')
            ->first();

        return [
            'canSpin' => ! $nextAt,
            'nextAt' => self::nextSpinText($nextAt),
            'once' => ($page->roulette['frequency'] ?? 'day') === 'once',
            'last' => $lastSpin?->toApi(),
        ];
    }

    // Girar. El premio lo decide el servidor, no el navegador.
    public function rouletteSpin(Request $request, string $publicId)
    {
        $data = $request->validate(['device' => 'required|string|min:8|max:64']);
        $page = $this->roulettePage($publicId);
        $device = $data['device'];

        // El lock evita que el mismo celular gire dos veces si manda dos peticiones al mismo tiempo.
        $lock = Cache::lock("roulette:{$page->id}:{$device}", 5);

        return $lock->block(3, function () use ($page, $device) {
            if (RouletteSpin::nextAt($page, $device)) {
                return response()->json(['message' => 'Ya giraste la ruleta. Vuelve pronto por otra oportunidad.'], 429);
            }

            $slices = RouletteSpin::slices($page);
            $index = RouletteSpin::draw($slices);
            $won = empty($slices[$index]['empty']);
            [$redeemFrom, $expiresAt] = RouletteSpin::window($page);

            $spin = RouletteSpin::create([
                'page_id' => $page->id,
                'device' => $device,
                'prize' => $won ? $slices[$index]['label'] : null,
                'code' => $won ? RouletteSpin::newCode() : null,
                'redeem_from' => $won ? $redeemFrom : null,
                'expires_at' => $won ? $expiresAt : null,
            ]);

            return [
                'index' => $index,
                'won' => $won,
                'prize' => $slices[$index]['label'],
                'code' => $spin->code,
                'redeemFrom' => $spin->redeem_from?->toIso8601String(),
                'expiresAt' => $spin->expires_at?->toIso8601String(),
                'nextAt' => self::nextSpinText(RouletteSpin::nextAt($page, $device)),
            ];
        });
    }

    // ---------- Lealtad ----------

    // Con $allowPaused = true se puede ver la tarjeta aunque el negocio haya pausado el programa
    // (pero no unirse).
    private function loyaltyPage(string $publicId, bool $allowPaused = false): Page
    {
        $card = $this->activeCardWithPage($publicId);
        $page = Page::findOrFail($card->page_id);

        if ($page->blocked_at) {
            abort(404);
        }
        if (! $allowPaused && ! Loyalty::active($page)) {
            abort(404);
        }

        return $page;
    }

    // El cliente se une con su nombre y WhatsApp. Si ya era miembro, recibe la misma tarjeta.
    // Si hay WhatsApp configurado se la mandamos; si no, la página le deja mandársela a sí mismo.
    public function loyaltyJoin(Request $request, string $publicId)
    {
        $data = $request->validate([
            'name' => 'required|string|max:60',
            'phone' => 'required|string|max:30',
        ]);
        $page = $this->loyaltyPage($publicId);

        $phone = LoyaltyStamp::normalize($data['phone']);
        if (strlen($phone) !== 10) {
            $message = 'Escribe un WhatsApp de 10 dígitos.';

            return response()->json(['message' => $message, 'errors' => ['phone' => [$message]]], 422);
        }

        $member = LoyaltyStamp::firstOrCreate(['page_id' => $page->id, 'phone' => $phone]);

        // Los sellos de bienvenida solo se dan la primera vez.
        $isFirstTime = ! $member->joined_at;
        $changes = [
            'name' => trim($data['name']),
            'joined_at' => $member->joined_at ?? now(),
        ];
        if ($isFirstTime) {
            $changes['stamps'] = $member->stamps + Loyalty::WELCOME_STAMPS;
        }
        $member->update($changes);

        $publicId = strtoupper($publicId);
        $token = $member->ensureToken();

        $sent = false;
        if (WhatsApp::enabled()) {
            try {
                WhatsApp::sendLoyaltyCard($phone, $member->name, $page->name, "{$publicId}/lealtad/{$token}");
                $sent = true;
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return [
            'token' => $token,
            'url' => Loyalty::cardUrl($page, $member, $publicId),
            'whatsappSent' => $sent,
            'welcome' => $isFirstTime ? Loyalty::WELCOME_STAMPS : 0,
        ];
    }

    // La tarjeta de sellos del cliente (la abre con su token).
    public function loyaltyCard(string $publicId, string $token)
    {
        $page = $this->loyaltyPage($publicId, true);
        $member = LoyaltyStamp::where('page_id', $page->id)
            ->where('token', strtoupper($token))
            ->firstOrFail();
        $public = $page->toPublicApi();

        $data = [
            'business' => [
                'name' => $page->name,
                'category' => $page->category,
                'photo' => $public['photo'] ?? null,
                'theme' => $public['theme'] ?? null,
            ],
            'member' => [
                'name' => $member->name,
                'phone' => substr($member->phone, -4), // solo los últimos 4 dígitos
                'token' => $member->token,
            ],
            ...Loyalty::state($page, $member),
            'url' => Loyalty::cardUrl($page, $member, strtoupper($publicId)),
            'community' => Loyalty::community($page),
        ];

        return response()->json($data)->header('Cache-Control', 'no-store, max-age=0');
    }

    // ---------- Otros ----------

    // Foto del negocio en Google Maps. Si no hay, el frontend usa las iniciales.
    public function photo(string $publicId)
    {
        $card = $this->activeCardWithPage($publicId);
        $placeId = Page::findOrFail($card->page_id)->googlePlaceId();

        if (! $placeId || ! GooglePlaces::enabled()) {
            return ['photo' => null];
        }

        try {
            return ['photo' => GooglePlaces::photo($placeId)];
        } catch (\Throwable $e) {
            report($e);

            return ['photo' => null];
        }
    }

    // Perfil de WiFi para iPhone (.mobileconfig). El cliente lo instala y se conecta sin escribir la contraseña.
    // Sirve para las tarjetas de WiFi directo y para el WiFi de la mini página.
    public function wifiProfile(string $publicId)
    {
        $card = Card::where('public_id', strtoupper($publicId))
            ->where('status', 'Activa')
            ->whereNull('blocked_reason')
            ->firstOrFail();

        $page = null;
        if ($card->page_id) {
            $page = Page::find($card->page_id);
        }
        if ($page && $page->blocked_at) {
            abort(404);
        }

        $wifi = $page ? $page->toPublicApi()['wifi'] : $card->wifi();
        if (! $wifi || empty($wifi['ssid'])) {
            abort(404);
        }

        $security = $wifi['security'] ?? 'WPA';
        $isOpen = empty($wifi['password']) || $security === 'nopass';
        if ($isOpen) {
            $type = 'None';
        } elseif ($security === 'WEP') {
            $type = 'WEP';
        } else {
            $type = 'WPA';
        }

        $ssid = $this->xml($wifi['ssid']);
        $name = $this->xml($page?->name ?? $card->business ?? 'ClipCard');
        $id = 'xyz.clipcard.wifi.'.$card->public_id;
        $networkUuid = $this->uuid($id.'.red');
        $profileUuid = $this->uuid($id);

        $passwordLine = '';
        if (! $isOpen) {
            $passwordLine = "\n      <key>Password</key><string>{$this->xml($wifi['password'])}</string>";
        }

        $xml = <<<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>PayloadType</key><string>com.apple.wifi.managed</string>
      <key>PayloadVersion</key><integer>1</integer>
      <key>PayloadIdentifier</key><string>{$id}.red</string>
      <key>PayloadUUID</key><string>{$networkUuid}</string>
      <key>PayloadDisplayName</key><string>WiFi {$ssid}</string>
      <key>SSID_STR</key><string>{$ssid}</string>
      <key>EncryptionType</key><string>{$type}</string>{$passwordLine}
      <key>AutoJoin</key><true/>
      <key>HIDDEN_NETWORK</key><false/>
    </dict>
  </array>
  <key>PayloadType</key><string>Configuration</string>
  <key>PayloadVersion</key><integer>1</integer>
  <key>PayloadIdentifier</key><string>{$id}</string>
  <key>PayloadUUID</key><string>{$profileUuid}</string>
  <key>PayloadDisplayName</key><string>WiFi de {$name}</string>
  <key>PayloadDescription</key><string>Conecta este iPhone a la red WiFi de {$name}.</string>
  <key>PayloadOrganization</key><string>ClipCard</string>
  <key>PayloadRemovalDisallowed</key><false/>
</dict>
</plist>
XML;

        return response($xml, 200, [
            'Content-Type' => 'application/x-apple-aspen-config',
            'Content-Disposition' => 'attachment; filename="wifi-'.$card->public_id.'.mobileconfig"',
            'Cache-Control' => 'no-store',
        ]);
    }

    // Escapa un texto para meterlo en el XML.
    private function xml(?string $value): string
    {
        return htmlspecialchars((string) $value, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }

    // Siempre da el mismo UUID para el mismo texto. Así, si se reinstala el perfil, reemplaza al anterior.
    private function uuid(string $seed): string
    {
        $hash = md5($seed);

        return strtoupper(
            substr($hash, 0, 8).'-'.substr($hash, 8, 4).'-'.substr($hash, 12, 4).'-'.substr($hash, 16, 4).'-'.substr($hash, 20, 12)
        );
    }

    // Archivos del menú que subió el negocio (PDF o imagen).
    public function file(string $name)
    {
        if (preg_match('/^[A-Za-z0-9]{32}\.(pdf|jpe?g|png|webp)$/', $name) !== 1) {
            abort(404);
        }

        $path = 'uploads/'.$name;
        if (! Files::disk()->exists($path)) {
            abort(404);
        }

        // Cada archivo tiene un nombre único que no cambia, así que el celular lo puede guardar un año.
        return Files::disk()->response($path, null, [
            'Cache-Control' => 'public, max-age=31536000, immutable',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
