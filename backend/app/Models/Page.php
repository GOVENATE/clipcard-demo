<?php

namespace App\Models;

use App\Services\BusinessImages;
use App\Services\GooglePlaces;
use App\Services\LinkGuard;
use App\Services\LogoCleaner;
use App\Services\Loyalty;
use App\Services\Menu;
use App\Support\Categories;
use App\Support\Files;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;

// Mini página de un negocio. Es lo que ven todas sus tarjetas al tocarlas o escanearlas.
class Page extends Model
{
    protected $guarded = [];

    protected $casts = [
        'blocked_at' => 'datetime',
        'sections' => 'array',
        'links' => 'array',
        'wifi' => 'array',
        'menu' => 'array',
        'promos' => 'array',
        'loyalty' => 'array',
        'roulette' => 'array',
        'whatsapp_channel' => 'array',
        'google_rating_breakdown' => 'array',
        'reviews_synced_at' => 'datetime',
        'reviews_full_at' => 'datetime',
        'reviews_requested_at' => 'datetime',
        'reviews_claimed_at' => 'datetime',
        'images_checked_at' => 'datetime',
        'baseline_at' => 'datetime',
    ];

    const CHANNEL_DEFAULT = '¿Quieres recibir recompensas y promociones? Únete a nuestro canal de WhatsApp.';
    const SECTIONS = ['reviews', 'links', 'wifi', 'menu', 'promos', 'loyalty', 'roulette'];
    const LINKS = ['instagram', 'facebook', 'tiktok', 'whatsapp', 'website'];

    // La mini web siempre muestra 4 promociones (las vacías dicen "Próximamente").
    const MAX_PROMOS = 4;

    // Lo que ve el cliente después de calificar, si el negocio no escribió otro mensaje.
    const WELCOME_DEFAULT = 'Gracias por visitarnos';

    // Diseños que ya no se ofrecen. Se muestran como "light" (Crema).
    const OLD_THEMES = ['gold', 'graphite', 'forest', 'fire', 'mint'];

    protected static function booted(): void
    {
        // Si cambió el WiFi, los chips que lo tienen grabado quedan desactualizados.
        static::updated(function (Page $page) {
            if ($page->wasChanged('wifi')) {
                Card::where('page_id', $page->id)->update(['content_changed_at' => now()]);
            }
        });

        static::saving(function (Page $page) {
            // Si subieron un logo, le quito el margen blanco (a las fotos no les hace nada).
            if ($page->isDirty('photo_url')) {
                $cleanUrl = LogoCleaner::cleanStored($page->photo_url);
                if ($cleanUrl) {
                    $page->photo_url = $cleanUrl;
                }
            }

            // El link de la Comunidad de WhatsApp se edita en Lealtad, no en el editor de la página.
            // Si lo que llega no trae "community", conservo el que ya estaba en vez de borrarlo.
            if ($page->exists && $page->isDirty('loyalty') && is_array($page->loyalty) && ! array_key_exists('community', $page->loyalty)) {
                $before = json_decode((string) $page->getRawOriginal('loyalty'), true);
                $oldCommunity = $before['community'] ?? null;
                if ($oldCommunity) {
                    $page->loyalty = [...$page->loyalty, 'community' => $oldCommunity];
                }
            }
        });
    }

    public function googleReviews(): HasMany
    {
        return $this->hasMany(GoogleReview::class);
    }

    // Regla de validación: la imagen tiene que ser un archivo subido a ClipCard,
    // no un link a otro sitio (que podría rastrear a los visitantes).
    public static function ownFile(): \Closure
    {
        return function (string $attribute, $value, \Closure $fail) {
            if (! $value) {
                return;
            }

            // Nuestro dominio: el de esta petición o el de APP_URL (los comandos guardan con APP_URL).
            $ourHosts = array_filter([
                parse_url(url('/'), PHP_URL_HOST),
                parse_url((string) config('app.url'), PHP_URL_HOST),
            ]);
            $ourHosts = array_map('strtolower', $ourHosts);

            $parts = parse_url((string) $value);
            $isOurHost = in_array(strtolower($parts['host'] ?? ''), $ourHosts, true);
            $isOurFile = preg_match('~^/api/public/files/[A-Za-z0-9]{16,64}\.(jpe?g|png|webp|pdf)$~', $parts['path'] ?? '');

            if (! $isOurHost || ! $isOurFile) {
                $fail('Sube la imagen desde aquí; no se aceptan enlaces a otros sitios.');
            }
        };
    }

    // Mensajes en español para los errores que se pueden ver en el editor.
    // $prefix = "page." cuando la página viene dentro de otro formulario.
    public static function messages(string $prefix = ''): array
    {
        return [
            $prefix.'loyalty.goal.between' => 'La tarjeta de lealtad necesita de 4 a 30 sellos (al unirse ya le regalamos 2).',
        ];
    }

    // Reglas de validación. Las usan el panel del negocio y el del admin.
    public static function rules(): array
    {
        $rules = [
            'name' => 'required|string|max:160',
            'category' => 'nullable|string|max:60',
            'placeId' => 'nullable|string|max:300',
            'googleReviewUrl' => ['nullable', 'url', 'max:2000', LinkGuard::rule('google')],
            'photoUrl' => 'nullable|url|max:2000',
            'coverUrl' => ['nullable', 'url', 'max:2000', self::ownFile()],
            'backgroundUrl' => 'nullable|url|max:2000',
            'theme' => ['nullable', 'string', 'max:20', 'regex:/^(light|dark|sunset|ocean|peach|lavender|rose|photo|c:#[0-9a-fA-F]{6})$/'],

            'sections' => 'nullable|array',
            'links' => 'nullable|array',

            'wifi' => 'nullable|array',
            'wifi.ssid' => 'nullable|string|max:64',
            'wifi.password' => 'nullable|string|max:64',
            'wifi.security' => 'nullable|in:WPA,WEP,nopass',

            'menu' => 'nullable|array',
            'menu.ai' => 'nullable|boolean',
            'menu.url' => ['nullable', 'url', 'max:2000', LinkGuard::rule()],

            'promos' => 'nullable|array|max:'.self::MAX_PROMOS,
            'promos.*.title' => 'nullable|string|max:80',
            'promos.*.text' => 'nullable|string|max:300',
            'promos.*.until' => 'nullable|date_format:Y-m-d',
            'promos.*.image' => ['nullable', 'url', 'max:2000', self::ownFile()],
            'promos.*.itemId' => 'nullable|integer',

            'welcomeMessage' => 'nullable|string|max:160',

            'loyalty' => 'nullable|array',
            'loyalty.goal' => 'nullable|integer|between:4,30',
            'loyalty.reward' => 'nullable|string|max:120',
            'loyalty.pin' => 'nullable|digits:4',

            'roulette' => 'nullable|array',
            'roulette.frequency' => 'nullable|in:day,week,month,once',
            'roulette.redeemAfter' => 'nullable|integer|between:0,7',
            'roulette.redeemDays' => 'nullable|integer|between:1,30',
            'roulette.title' => 'nullable|string|max:60',
            'roulette.prizes' => 'nullable|array|max:8',
            'roulette.prizes.*.label' => 'nullable|string|max:40',
            'roulette.prizes.*.chance' => 'nullable|integer|between:0,100',

            'channel' => 'nullable|array',
            'channel.afterSpin' => 'nullable|boolean',
            'channel.message' => 'nullable|string|max:160',
            'channel.url' => [
                'nullable',
                'url',
                'max:300',
                'regex:#^https://(www\.)?(whatsapp\.com/channel/|chat\.whatsapp\.com/)[A-Za-z0-9_-]+#',
                LinkGuard::rule('whatsapp'),
            ],
        ];

        foreach (self::SECTIONS as $section) {
            $rules["sections.$section"] = 'nullable|boolean';
        }

        // Cada red solo acepta su propio dominio. El sitio web acepta cualquiera que no esté bloqueado.
        foreach (self::LINKS as $link) {
            $kind = $link === 'website' ? null : $link;
            $rules["links.$link"] = ['nullable', 'url', 'max:500', LinkGuard::rule($kind)];
        }

        return $rules;
    }

    // Convierte lo que llega del formulario (ya validado) en columnas de la tabla.
    public static function fromInput(array $data): array
    {
        $theme = $data['theme'] ?? 'light';
        // Si eligieron "foto" pero no subieron fondo, uso el tema oscuro.
        if (($data['theme'] ?? null) === 'photo' && empty($data['backgroundUrl'])) {
            $theme = 'dark';
        }

        $sections = [];
        foreach (self::SECTIONS as $section) {
            $sections[$section] = (bool) ($data['sections'][$section] ?? false);
        }

        $links = [];
        foreach (self::LINKS as $link) {
            $links[$link] = ($data['links'][$link] ?? null) ?: null;
        }

        // Los cuadros vacíos del editor (sin título ni imagen) no se guardan.
        $promos = [];
        foreach ($data['promos'] ?? [] as $promo) {
            if (trim($promo['title'] ?? '') === '' && empty($promo['image'])) {
                continue;
            }
            $promos[] = [
                'title' => trim($promo['title'] ?? ''),
                'text' => ($promo['text'] ?? null) ?: null,
                'until' => $promo['until'] ?? null,
                'image' => ($promo['image'] ?? null) ?: null,
                'itemId' => isset($promo['itemId']) ? (int) $promo['itemId'] : null,
            ];
        }

        $columns = [
            'name' => $data['name'],
            'category' => $data['category'] ?? null,
            'place_id' => $data['placeId'] ?? null,
            'google_review_url' => $data['googleReviewUrl'] ?? null,
            'photo_url' => $data['photoUrl'] ?? null,
            'cover_url' => $data['coverUrl'] ?? null,
            'background_url' => $data['backgroundUrl'] ?? null,
            'theme' => $theme,
            'sections' => $sections,
            'links' => $links,
            'wifi' => [
                'ssid' => $data['wifi']['ssid'] ?? null,
                'password' => $data['wifi']['password'] ?? null,
                'security' => $data['wifi']['security'] ?? 'WPA',
            ],
            'menu' => [
                'url' => ($data['menu']['url'] ?? null) ?: null,
                'ai' => (bool) ($data['menu']['ai'] ?? true),
            ],
            'promos' => $promos,
            'loyalty' => [
                'goal' => (int) ($data['loyalty']['goal'] ?? 8),
                'reward' => ($data['loyalty']['reward'] ?? null) ?: null,
                'pin' => ($data['loyalty']['pin'] ?? null) ?: null,
            ],
        ];

        // Ruleta, canal y mensaje de bienvenida solo se cambian si vienen en la petición.
        // Así, una pantalla vieja que no los manda no borra lo que ya estaba.
        if (array_key_exists('roulette', $data)) {
            $roulette = $data['roulette'];

            $prizes = [];
            foreach ($roulette['prizes'] ?? [] as $prize) {
                if (trim($prize['label'] ?? '') === '') {
                    continue;
                }
                $prizes[] = ['label' => trim($prize['label']), 'chance' => (int) ($prize['chance'] ?? 0)];
            }

            $columns['roulette'] = [
                'frequency' => $roulette['frequency'] ?? 'day',
                'redeemAfter' => (int) ($roulette['redeemAfter'] ?? RouletteSpin::REDEEM_AFTER),
                'redeemDays' => (int) ($roulette['redeemDays'] ?? RouletteSpin::REDEEM_DAYS),
                'title' => trim((string) ($roulette['title'] ?? '')) ?: null,
                'prizes' => $prizes,
            ];
        }

        if (array_key_exists('channel', $data)) {
            $columns['whatsapp_channel'] = [
                'url' => ($data['channel']['url'] ?? null) ?: null,
                'afterSpin' => (bool) ($data['channel']['afterSpin'] ?? true),
                'message' => trim((string) ($data['channel']['message'] ?? '')) ?: null,
            ];
        }

        if (array_key_exists('welcomeMessage', $data)) {
            // Vacío = se usa el mensaje de siempre.
            $columns['welcome_message'] = trim((string) $data['welcomeMessage']) ?: null;
        }

        return $columns;
    }

    // Mensaje después de calificar: el del negocio o "Gracias por visitarnos".
    public function welcomeMessage(): string
    {
        return trim((string) $this->welcome_message) ?: self::WELCOME_DEFAULT;
    }

    // Guarda un archivo del menú (PDF o imagen) y regresa su link público.
    public static function storeUpload(UploadedFile $file): string
    {
        $extension = strtolower($file->getClientOriginalExtension() ?: $file->extension());
        $name = Str::random(32).'.'.$extension;
        Files::disk()->putFileAs('uploads', $file, $name);

        return url('/api/public/files/'.$name);
    }

    // Cuántos botones muestra la página. Sirve para decidir cómo acomodarla.
    public static function destinationCount(array $columns): int
    {
        $on = $columns['sections'];

        $count = (int) $on['reviews'] + (int) $on['wifi'] + (int) $on['menu'] + (int) $on['promos'] + (int) $on['loyalty'];
        $count += (int) ($on['roulette'] ?? false);
        if ($on['links']) {
            $count += count(array_filter($columns['links']));
        }

        return $count;
    }

    // El place_id de Google: el guardado o, en páginas viejas, el que viene en el link de reseñas.
    public function googlePlaceId(): ?string
    {
        if ($this->place_id) {
            return $this->place_id;
        }

        $query = (string) parse_url((string) $this->google_review_url, PHP_URL_QUERY);
        parse_str($query, $params);

        return $params['placeid'] ?? null;
    }

    private function section(string $name): bool
    {
        $sections = $this->sections ?? [];

        return (bool) ($sections[$name] ?? false);
    }

    private function linksData(): array
    {
        $saved = $this->links ?? [];
        $links = [];
        foreach (self::LINKS as $link) {
            $links[$link] = $saved[$link] ?? null;
        }

        return $links;
    }

    // Todo lo de la página para editarla (lo ve el dueño o el admin).
    public function toApi(): array
    {
        $sections = [];
        foreach (self::SECTIONS as $section) {
            $sections[$section] = $this->section($section);
        }

        return [
            'id' => $this->id,
            'accountId' => $this->account_id,
            'name' => $this->name,
            'category' => $this->category,
            'blockedReason' => $this->blocked_at ? ($this->blocked_reason ?? 'Bloqueada') : null,
            'placeId' => $this->place_id,
            'googleReviewUrl' => $this->google_review_url,
            'photoUrl' => $this->photo_url,
            'coverUrl' => $this->cover_url,
            'googleCoverUrl' => $this->google_cover_url,
            'googleLogoUrl' => $this->google_logo_url,
            'images' => [
                'coverSource' => $this->google_cover_source,
                'logoSource' => $this->google_logo_source,
                'checkedAt' => $this->images_checked_at?->toIso8601String(),
                'attempts' => (int) $this->images_attempts,
                'error' => $this->images_error,
            ],
            'backgroundUrl' => $this->background_url,
            'theme' => $this->themeId(),
            'sections' => $sections,
            'links' => $this->linksData(),
            'wifi' => [
                'ssid' => $this->wifi['ssid'] ?? null,
                'password' => $this->wifi['password'] ?? null,
                'security' => $this->wifi['security'] ?? 'WPA',
            ],
            'menu' => [
                'url' => $this->menu['url'] ?? null,
                'ai' => (bool) ($this->menu['ai'] ?? true),
            ],
            'promos' => $this->promos ?? [],
            'loyalty' => [
                'goal' => $this->loyalty['goal'] ?? 8,
                'reward' => $this->loyalty['reward'] ?? null,
                'pin' => $this->loyalty['pin'] ?? null,
            ],
            'roulette' => [
                'frequency' => $this->roulette['frequency'] ?? 'day',
                'redeemAfter' => (int) ($this->roulette['redeemAfter'] ?? RouletteSpin::REDEEM_AFTER),
                'redeemDays' => (int) ($this->roulette['redeemDays'] ?? RouletteSpin::REDEEM_DAYS),
                'title' => $this->roulette['title'] ?? null,
                'prizes' => $this->roulette['prizes'] ?? [],
            ],
            'channel' => [
                'url' => $this->whatsapp_channel['url'] ?? null,
                'afterSpin' => (bool) ($this->whatsapp_channel['afterSpin'] ?? true),
                'message' => $this->whatsapp_channel['message'] ?? null,
            ],
            'welcomeMessage' => $this->welcomeMessage(),
            'cards' => Card::where('page_id', $this->id)->count(),
            'updated' => Dates::short($this->updated_at),
        ];
    }

    // Borra lo que se trajo de Google (reseñas, calificación, fotos...) para volver a leerlo desde cero.
    public function forgetGoogleData(): void
    {
        $this->googleReviews()->delete();

        // Si es otro negocio de Google (o los datos estaban mal), su historial ya no sirve.
        PageReviewSnapshot::where('page_id', $this->id)->delete();

        $this->update([
            'google_address' => null,
            'google_title' => null,
            'google_cid' => null,
            'google_rating' => null,
            'google_review_count' => null,
            'baseline_rating' => null,
            'baseline_review_count' => null,
            'baseline_at' => null,
            'google_rating_breakdown' => null,
            'reviews_synced_at' => null,
            'reviews_full_at' => null,
            'reviews_fail_count' => 0,
            'reviews_sync_error' => null,
            'google_cover_url' => null,
            'google_logo_url' => null,
            'images_checked_at' => null,
            'google_cover_source' => null,
            'google_logo_source' => null,
            'images_attempts' => 0,
            'images_error' => null,
        ]);
    }

    // Se llama después de guardar la página:
    // - Si cambió el negocio de Google, borro los datos del anterior.
    // - Busco portada y logo automáticos.
    // - Si falta la categoría o la dirección, se las pido a Google Places.
    public function syncGoogleIdentity(?string $previousPlaceId = null): void
    {
        $placeId = $this->googlePlaceId();

        if ($previousPlaceId !== null && $previousPlaceId !== $placeId) {
            $this->forgetGoogleData();
        }

        // Portada y logo: se buscan después de mandar la respuesta, para no hacer esperar al usuario.
        $hasWebsite = ! empty(($this->links ?? [])['website']);
        if (! $this->images_checked_at && ($placeId || $hasWebsite)) {
            $id = $this->id;
            app()->terminating(function () use ($id) {
                $page = self::find($id);
                if ($page) {
                    BusinessImages::refresh($page);
                }
            });
        }

        if (! $placeId || ! GooglePlaces::enabled()) {
            return;
        }
        if ($this->google_address && $this->category) {
            return;
        }

        try {
            $details = GooglePlaces::details($placeId);

            // Si no tiene categoría, uso la de Google Maps ("Cafetería", "Restaurante"...).
            if (! $this->category) {
                $category = Categories::fromGoogle($details['category'] ?? null);
                if ($category) {
                    $this->update(['category' => $category]);
                }
            }

            if ($this->google_address) {
                return;
            }

            $this->update([
                'google_address' => $details['address'],
                'google_title' => $details['name'],
                'google_rating' => $this->google_rating ?? $details['rating'],
                'google_review_count' => $this->google_review_count ?? $details['count'],
            ]);

            // Es el primer dato que tenemos del negocio: queda como punto de partida.
            PageReviewSnapshot::record($this);
        } catch (\Throwable $e) {
            report($e);
        }
    }

    // Guarda el WiFi de la página en las redes de la cuenta, para poder elegirlo después.
    public function rememberWifi(): void
    {
        $ssid = trim((string) ($this->wifi['ssid'] ?? ''));
        if ($ssid === '') {
            return;
        }

        $isOpen = ($this->wifi['security'] ?? 'WPA') === 'nopass';
        $password = $isOpen ? null : ($this->wifi['password'] ?? null);

        WifiNetwork::remember($this->account_id, $ssid, $password);
    }

    private function themeId(): string
    {
        $theme = $this->theme ?? 'light';
        if (in_array($theme, self::OLD_THEMES, true)) {
            return 'light';
        }

        return $theme;
    }

    // Lo que ve el público al escanear: solo las secciones que están encendidas y tienen datos.
    public function toPublicApi(): array
    {
        $links = array_filter($this->linksData());

        $wifi = null;
        if ($this->section('wifi') && ! empty($this->wifi['ssid'])) {
            $wifi = [
                'ssid' => $this->wifi['ssid'],
                'password' => $this->wifi['password'] ?? null,
                'security' => $this->wifi['security'] ?? 'WPA',
            ];
        }

        // Solo las promociones que no han vencido (máximo 4).
        $today = now()->toDateString();
        $promos = [];
        foreach ($this->promos ?? [] as $promo) {
            if (! empty($promo['until']) && $promo['until'] < $today) {
                continue;
            }
            $promos[] = [
                'title' => $promo['title'] ?? '',
                'text' => $promo['text'] ?? null,
                'until' => $promo['until'] ?? null,
                'image' => $promo['image'] ?? null,
                'itemId' => $promo['itemId'] ?? null,
            ];
            if (count($promos) === self::MAX_PROMOS) {
                break;
            }
        }

        // Menú digital (si hay platillos) o el archivo/link del menú.
        $menu = null;
        if ($this->section('menu')) {
            $hasDigitalMenu = Menu::hasItems($this);
            if ($hasDigitalMenu || ! empty($this->menu['url'])) {
                $menu = ['url' => $this->menu['url'] ?? null, 'digital' => $hasDigitalMenu];
            }
        }

        $loyalty = null;
        if ($this->section('loyalty') && ! empty($this->loyalty['reward'])) {
            $loyalty = [
                'goal' => (int) ($this->loyalty['goal'] ?? 8),
                'reward' => $this->loyalty['reward'] ?? null,
            ];
        }

        // La ruleta solo sale si al menos un premio tiene probabilidad.
        $roulette = null;
        if ($this->section('roulette') && $this->hasPrizeWithChance()) {
            $slices = [];
            foreach (RouletteSpin::slices($this) as $slice) {
                $slices[] = ['label' => $slice['label'], 'color' => $slice['color'], 'empty' => $slice['empty'] ?? false];
            }
            $roulette = [
                'title' => $this->roulette['title'] ?? null,
                'frequency' => $this->roulette['frequency'] ?? 'day',
                'slices' => $slices,
            ];
        }

        $channel = null;
        if (! empty($this->whatsapp_channel['url'])) {
            $channel = [
                'url' => $this->whatsapp_channel['url'],
                'afterSpin' => (bool) ($this->whatsapp_channel['afterSpin'] ?? true),
                'message' => ($this->whatsapp_channel['message'] ?? null) ?: self::CHANNEL_DEFAULT,
            ];
        }

        // El logo que sube el negocio o el de su sitio web se muestra completo (contain).
        // Una foto de perfil o del local llena el círculo (cover).
        $isLogo = $this->photo_url || in_array($this->google_logo_source, ['website', 'maps'], true);

        return [
            'name' => $this->name,
            'category' => $this->category,
            'photo' => $this->photo_url ?: $this->google_logo_url,
            'photoFit' => $isLogo ? 'contain' : 'cover',
            'cover' => $this->cover_url ?: $this->google_cover_url,
            'background' => $this->theme === 'photo' ? $this->background_url : null,
            'theme' => $this->themeId(),
            'reviews' => $this->section('reviews') ? ['googleUrl' => $this->google_review_url] : null,
            'links' => $this->section('links') && $links ? $links : null,
            'wifi' => $wifi,
            'menu' => $menu,
            'promos' => $this->section('promos') && $promos ? $promos : null,
            'loyalty' => $loyalty,
            'roulette' => $roulette,
            'channel' => $channel,
            // Botón "Comunidad WhatsApp": el canal de recompensas o, si no hay, la comunidad de lealtad.
            'community' => ($this->whatsapp_channel['url'] ?? null) ?: (Loyalty::community($this) ?: null),
            'welcomeMessage' => $this->welcomeMessage(),
        ];
    }

    private function hasPrizeWithChance(): bool
    {
        foreach ($this->roulette['prizes'] ?? [] as $prize) {
            if ((int) ($prize['chance'] ?? 0) > 0) {
                return true;
            }
        }

        return false;
    }
}
