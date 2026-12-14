<?php

namespace Database\Seeders;

use App\Models\Account;
use App\Models\Card;
use App\Models\CardEvent;
use App\Models\Feedback;
use App\Models\GoogleReview;
use App\Models\LoyaltyStamp;
use App\Models\Lot;
use App\Models\MenuItem;
use App\Models\Page;
use App\Models\PageClick;
use App\Models\PageReviewSnapshot;
use App\Models\RouletteSpin;
use App\Models\Scan;
use App\Models\Subscription;
use App\Models\User;
use App\Services\Menu;
use App\Support\Demo;
use App\Support\Files;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Datos de la demo pública (DEMO_MODE): un negocio FICTICIO (Café Aurora) con actividad de los últimos 30 días, para que
 * el dueño vea su panel lleno y cualquiera abra la MiniWeb que ven sus clientes. Lo corre `php artisan demo:reset` cada 20 minutos.
 * Las fechas son relativas a hoy; los números salen de una semilla fija para que la demo se vea igual tras cada reinicio.
 */
class DemoSeeder extends Seeder
{
    private const ASSETS = ['cover.jpg', 'logo.jpg', 'promo-chilaquiles.jpg', 'promo-pay.jpg', 'promo-latte.jpg', 'promo-frappe.jpg'];

    private Carbon $now;

    public function run(): void
    {
        abort_unless(Demo::enabled(), 403, 'DemoSeeder solo corre con DEMO_MODE=true.');
        mt_srand(2026);
        $this->now = now();
        $img = $this->assets();

        $owner = $this->owner();

        $lot = Lot::create(['id' => 'LOTE-001', 'country' => 'MX', 'name' => 'Tarjetas NFC · Diciembre', 'product' => 'Card', 'chip' => 'NTAG215', 'notes' => 'Lote de la demo', 'from_n' => 1, 'to_n' => 2]);
        $stands = Lot::create(['id' => 'LOTE-002', 'country' => 'MX', 'name' => 'Carteles de mostrador', 'product' => 'Cartel', 'chip' => 'NTAG215', 'notes' => '', 'from_n' => 3, 'to_n' => 3]);

        // ---------- El negocio de la demo ----------
        $aurora = $this->account($owner, 'Café Aurora', '4421234567', 75);
        $page = $this->auroraPage($aurora, $img);
        $cards = [
            $this->card($lot, 1, 'Activa', $aurora, $page, 'Mostrador', 70),
            $this->card($lot, 2, 'Activa', $aurora, $page, 'Mesa terraza', 60),
            $this->card($stands, 3, 'Activa', $aurora, $page, 'Cartel entrada', 45),
        ];
        $this->activity($page, $cards, 30, 1.0);
        $this->reviews($page);
        $this->roulette($page);
        $this->loyalty($page);
    }

    /** Copia las imágenes de la demo a los archivos públicos (las subidas de los visitantes las borra demo:reset). */
    private function assets(): array
    {
        $urls = [];
        foreach (self::ASSETS as $f) {
            $name = 'demo'.str_pad(preg_replace('/[^a-z]/', '', pathinfo($f, PATHINFO_FILENAME)), 28, '0').'.jpg';
            Files::disk()->put('uploads/'.$name, file_get_contents(__DIR__.'/demo/'.$f));
            $urls[pathinfo($f, PATHINFO_FILENAME)] = url('/api/public/files/'.$name);
        }
        return $urls;
    }

    /** El dueño del negocio: el único usuario con el que se entra a la demo. */
    private function owner(): User
    {
        return User::create(['name' => 'Laura Méndez', 'email' => Demo::ROLES['cliente']['email'], 'role' => 'client', 'phone' => '4421234567',
            'password' => Str::random(40), 'status' => 'Activo', 'must_change_password' => false, 'country' => 'MX',
            'terms_accepted_at' => $this->now, 'terms_version' => config('legal.terms_version')]);
    }

    private function account(?User $u, string $name, string $phone, int $daysAgo): Account
    {
        $acc = Account::create(['user_id' => $u?->id, 'name' => $name, 'email' => $u?->email, 'phone' => $phone, 'plan' => 'Máster', 'status' => 'Activo',
            'businesses' => [$name], 'country' => 'MX', 'service_started_at' => $this->now->copy()->subDays($daysAgo)]);
        $acc->forceFill(['created_at' => $this->now->copy()->subDays($daysAgo)])->saveQuietly();
        Subscription::create(['account_id' => $acc->id, 'plan' => 'Máster', 'status' => $daysAgo > 30 ? 'Activa' : 'Prueba',
            'start_at' => $this->now->copy()->subDays($daysAgo)->toDateString(), 'renewal_at' => $this->now->copy()->addDays(30 - $daysAgo % 30)->toDateString()]);
        return $acc;
    }

    private function card(Lot $lot, int $n, string $status, ?Account $acc, ?Page $page, ?string $label, int $daysAgo): Card
    {
        $active = $status === 'Activa';
        $c = Card::create([
            'id' => Card::tcId($n), 'public_id' => $n === 1 ? 'DEMO01' : 'DEMO'.str_pad((string) $n, 2, '0', STR_PAD_LEFT), 'activation_code' => 'DEMO-'.str_pad((string) $n, 4, '0', STR_PAD_LEFT).'-'.Card::code(2),
            'product' => $lot->product, 'chip' => $lot->chip, 'lot_id' => $lot->id, 'country' => 'MX', 'status' => $status, 'plan' => $active ? 'Máster' : null,
            'account_id' => $acc?->id, 'page_id' => $page?->id, 'business' => $page?->name, 'name' => $label ?? $page?->name,
            'destination' => $active ? 'Mini página' : null, 'activated_at' => $active ? $this->now->copy()->subDays($daysAgo) : null,
            'chip_written_at' => $status !== 'Pendiente de programación' ? $this->now->copy()->subDays($daysAgo + 2) : null,
        ]);
        $c->forceFill(['created_at' => $this->now->copy()->subDays($daysAgo + 3)])->saveQuietly();
        CardEvent::insert(array_values(array_filter([
            ['card_id' => $c->id, 'label' => 'Creada', 'created_at' => $this->now->copy()->subDays($daysAgo + 3)],
            $status !== 'Pendiente de programación' ? ['card_id' => $c->id, 'label' => 'Programada', 'created_at' => $this->now->copy()->subDays($daysAgo + 2)] : null,
            $active ? ['card_id' => $c->id, 'label' => 'Activa', 'created_at' => $this->now->copy()->subDays($daysAgo)] : null,
        ])));
        return $c;
    }

    private function auroraPage(Account $acc, array $img): Page
    {
        $page = Page::create([...Page::fromInput([
            'name' => 'Café Aurora', 'category' => 'Cafetería', 'theme' => 'dark',
            'sections' => ['reviews' => true, 'links' => true, 'wifi' => true, 'menu' => true, 'promos' => true, 'loyalty' => true, 'roulette' => true],
            'links' => ['instagram' => 'https://instagram.com/cafeaurora.demo', 'facebook' => 'https://www.facebook.com/cafeaurora.demo', 'whatsapp' => 'https://wa.me/524421234567'],
            'wifi' => ['ssid' => 'CafeAurora-Clientes', 'password' => 'aurora2026', 'security' => 'WPA'],
            'welcomeMessage' => '¡Gracias por visitarnos! Te esperamos pronto ☕',
            'roulette' => ['frequency' => 'day', 'title' => '¡Gira y gana en Café Aurora!', 'prizes' => [
                ['label' => 'Postre gratis', 'chance' => 10], ['label' => 'Café americano', 'chance' => 15],
                ['label' => 'Limonada gratis', 'chance' => 15], ['label' => 'Pan dulce gratis', 'chance' => 15]]],
        ]), 'account_id' => $acc->id, 'google_review_url' => 'https://search.google.com/local/writereview?placeid=DEMO-CAFE-AURORA',
            'cover_url' => $img['cover'], 'google_logo_url' => $img['logo'], 'google_logo_source' => 'profile', 'images_checked_at' => $this->now,
            'google_address' => 'Av. Universidad 120, Centro, Querétaro', 'google_title' => 'Café Aurora',
            'loyalty' => ['goal' => 8, 'reward' => 'un café americano gratis', 'pin' => null],
            'whatsapp_channel' => ['url' => 'https://chat.whatsapp.com/CafeAuroraDemo', 'afterSpin' => true, 'message' => null]]);

        Menu::import($page, ['categories' => [
            ['name' => 'Café', 'emoji' => 'local_cafe', 'items' => [
                ['name' => 'Capuchino', 'price' => 55, 'description' => 'Espresso doble con leche cremosa y espuma.', 'tags' => ['recomendado'], 'featured' => true],
                ['name' => 'Latte de temporada', 'price' => 65, 'description' => 'Canela y piloncillo, solo en diciembre.', 'tags' => ['nuevo'], 'featured' => true, 'image' => $img['promo-latte']],
                ['name' => 'Americano', 'price' => 40], ['name' => 'Espresso', 'price' => 35]]],
            ['name' => 'Desayunos', 'emoji' => 'egg_alt', 'items' => [
                ['name' => 'Chilaquiles con huevo', 'price' => 125, 'description' => 'Verdes o rojos, con crema, queso fresco y huevo estrellado.', 'tags' => ['recomendado'], 'featured' => true, 'image' => $img['promo-chilaquiles']],
                ['name' => 'Molletes', 'price' => 85, 'description' => 'Con frijol, queso gratinado y pico de gallo.'],
                ['name' => 'Bowl de fruta', 'price' => 75, 'tags' => ['vegetariano']]]],
            ['name' => 'Postres', 'emoji' => 'cake', 'items' => [
                ['name' => 'Pay de queso', 'price' => 60, 'description' => 'Receta de la casa con base de galleta.', 'image' => $img['promo-pay']],
                ['name' => 'Pan dulce', 'price' => 30, 'priceNote' => 'Pieza']]],
            ['name' => 'Bebidas frías', 'emoji' => 'local_drink', 'items' => [
                ['name' => 'Frappé de caramelo', 'price' => 70, 'priceNote' => '16 oz', 'image' => $img['promo-frappe']],
                ['name' => 'Limonada mineral', 'price' => 45]]],
        ]]);
        $item = fn (string $name) => MenuItem::where('page_id', $page->id)->where('name', $name)->value('id');
        $page->update(['promos' => [
            ['title' => 'Chilaquiles + café', 'text' => 'Desayuno completo de 8 a 11 am.', 'until' => null, 'image' => $img['promo-chilaquiles'], 'itemId' => $item('Chilaquiles con huevo')],
            ['title' => '2x1 en pay de queso', 'text' => 'De lunes a jueves.', 'until' => null, 'image' => $img['promo-pay'], 'itemId' => $item('Pay de queso')],
            ['title' => 'Latte de temporada', 'text' => 'Canela y piloncillo, solo en diciembre.', 'until' => null, 'image' => $img['promo-latte'], 'itemId' => $item('Latte de temporada')],
            ['title' => 'Frappé al 50%', 'text' => 'Los viernes después de las 5 pm.', 'until' => null, 'image' => $img['promo-frappe'], 'itemId' => $item('Frappé de caramelo')],
        ]]);
        return $page;
    }

    /** Escaneos, clics y opiniones de cada día: más los fines de semana y con tendencia a subir. */
    private function activity(Page $page, array $cards, int $days, float $traffic): void
    {
        $targets = ['google' => 26, 'menu' => 22, 'promos' => 14, 'roulette_spin' => 10, 'social:instagram' => 8, 'loyalty' => 6, 'wifi_connect' => 6,
            'review_stars:5' => 18, 'review_stars:4' => 4, 'review_stars:3' => 1, 'social:whatsapp' => 4, 'menu_item' => 9, 'promo:1' => 5];
        $scans = $clicks = $feedback = [];
        for ($d = $days; $d >= 0; $d--) {
            $day = $this->now->copy()->subDays($d)->startOfDay();
            $weekend = in_array($day->dayOfWeekIso, [5, 6, 7], true);
            $n = (int) round((8 + ($days - $d) * 0.35 + mt_rand(0, 7) + ($weekend ? 7 : 0)) * $traffic);
            if ($d === 0) $n = (int) round($n * min(1, max(0.2, $this->now->hour / 21)));
            for ($i = 0; $i < $n; $i++) {
                $at = $this->at($day, $d === 0);
                $card = $cards[array_rand($cards)];
                $scans[] = ['card_id' => $card->id, 'src' => mt_rand(1, 100) <= 62 ? 'nfc' : 'qr', 'destination' => 'Mini página', 'created_at' => $at];
                foreach ($this->pick($targets, mt_rand(1, 3)) as $t) $clicks[] = ['page_id' => $page->id, 'card_id' => $card->id, 'target' => $t, 'created_at' => $at->copy()->addSeconds(mt_rand(5, 90))];
                if (mt_rand(1, 100) <= 22) {
                    $r = $this->weighted([5 => 70, 4 => 16, 3 => 7, 2 => 4, 1 => 3]);
                    [$comment, $contact] = $r <= 3 ? $this->complaint() : [null, null];
                    $feedback[] = ['page_id' => $page->id, 'card_id' => $card->id, 'rating' => $r, 'comment' => $comment, 'contact' => $contact, 'to_google' => $r >= 4, 'created_at' => $at->copy()->addMinute()];
                }
            }
        }
        foreach (array_chunk($scans, 300) as $c) Scan::insert($c);
        foreach (array_chunk($clicks, 300) as $c) PageClick::insert($c);
        foreach (array_chunk($feedback, 300) as $c) Feedback::insert($c);
    }

    /** Reseñas de Google recientes y cómo subieron la calificación y el número de reseñas desde que empezó. */
    private function reviews(Page $page): void
    {
        $list = [
            ['Mariana López', 5, 'El mejor capuchino del centro y el personal súper amable. La ruleta está muy divertida.', 1],
            ['Jorge Ramírez', 5, 'Los chilaquiles con huevo están buenísimos. Volveremos.', 2],
            ['Sofía Hernández', 4, 'Muy rico todo, solo tardaron un poco en la mañana.', 4],
            ['Carlos Ruiz', 5, 'Ya llevo mi tarjeta de lealtad casi llena. Excelente servicio.', 6],
            ['Ana Torres', 5, 'Lugar muy bonito para trabajar, buen WiFi y café delicioso.', 9],
            ['Luis Gómez', 5, 'El pay de queso es de otro nivel.', 12],
            ['Valeria Castillo', 4, 'Buen ambiente y precios justos.', 15],
            ['Diego Morales', 5, 'Me gané un postre en la ruleta. ¡Muy buena idea!', 19],
        ];
        foreach ($list as $i => [$author, $rating, $text, $days]) {
            GoogleReview::create(['page_id' => $page->id, 'review_id' => 'demo-'.$i, 'author' => $author, 'rating' => $rating, 'text' => $text,
                'when_text' => $days === 1 ? 'hace un día' : "hace $days días", 'published_at' => $this->now->copy()->subDays($days), 'images' => [], 'first_seen_at' => $this->now->copy()->subDays($days)]);
        }
        $count = 148;
        $rating = 4.4;
        for ($d = 75; $d >= 0; $d--) {
            if ($d < 70) { $count += mt_rand(0, 3) + ($d < 30 ? 1 : 0); $rating = min(4.8, $rating + 0.006); }
            PageReviewSnapshot::create(['page_id' => $page->id, 'taken_on' => $this->now->copy()->subDays($d)->toDateString(), 'rating' => round($rating, 1), 'review_count' => $count,
                'breakdown' => ['5' => (int) ($count * 0.78), '4' => (int) ($count * 0.13), '3' => (int) ($count * 0.05), '2' => (int) ($count * 0.02), '1' => $count - (int) ($count * 0.78) - (int) ($count * 0.13) - (int) ($count * 0.05) - (int) ($count * 0.02)]]);
        }
        $page->forceFill(['google_rating' => round($rating, 1), 'google_review_count' => $count, 'reviews_synced_at' => $this->now->copy()->subHours(2), 'reviews_full_at' => $this->now->copy()->subDay(),
            'baseline_rating' => 4.4, 'baseline_review_count' => 148, 'baseline_at' => $this->now->copy()->subDays(75),
            'google_rating_breakdown' => PageReviewSnapshot::where('page_id', $page->id)->latest('taken_on')->value('breakdown')])->saveQuietly();
    }

    private function roulette(Page $page): void
    {
        $prizes = ['Postre gratis', 'Café americano', 'Limonada gratis', 'Pan dulce gratis'];
        for ($i = 0; $i < 60; $i++) {
            $at = $this->now->copy()->subMinutes(mt_rand(10, 60 * 24 * 21));
            $won = mt_rand(1, 100) <= 55;
            [$from, $until] = RouletteSpin::window($page, $at);
            RouletteSpin::create(['page_id' => $page->id, 'device' => 'demo-'.$i, 'prize' => $won ? $prizes[array_rand($prizes)] : null,
                'code' => $won ? Card::code(6) : null, 'redeem_from' => $won ? $from : null, 'expires_at' => $won ? $until : null,
                'redeemed_at' => $won && $until->isPast() && mt_rand(1, 100) <= 70 ? $from->copy()->addHours(mt_rand(9, 20)) : null,
                'created_at' => $at, 'updated_at' => $at]);
        }
    }

    private function loyalty(Page $page): void
    {
        $members = [['Mariana López', '4421112233', 7, 1, 3], ['Carlos Ruiz', '4422223344', 5, 1, 26], ['Sofía Hernández', '4423334455', 3, 3, 8],
            ['Diego Torres', '4424445566', 6, 0, 50], ['Valeria Gómez', '4425556677', 2, 0, 72], ['Andrés Castillo', '4426667788', 7, 2, 30],
            ['Fernanda Ruiz', '4427778800', 1, 0, 5], ['Ricardo Pérez', '4428889911', 4, 1, 12], ['Paola Medina', '4429990022', 8, 0, 1]];
        foreach ($members as [$name, $phone, $stamps, $rewards, $hours]) {
            LoyaltyStamp::create(['page_id' => $page->id, 'name' => $name, 'phone' => $phone, 'stamps' => $stamps, 'rewards' => $rewards,
                'last_stamp_at' => $this->now->copy()->subHours($hours), 'joined_at' => $this->now->copy()->subDays(10 + $rewards * 8)])->ensureToken();
        }
    }

    // ---------- utilidades ----------

    private function at(Carbon $day, bool $today): Carbon
    {
        $max = $today ? max(8 * 60, min(22 * 60, $this->now->hour * 60 + $this->now->minute - 1)) : 22 * 60;
        return $day->copy()->addMinutes(mt_rand(8 * 60, $max));
    }

    private function pick(array $weights, int $n): array
    {
        $out = [];
        for ($i = 0; $i < $n; $i++) $out[] = $this->weighted($weights);
        return array_values(array_unique($out));
    }

    private function weighted(array $weights): int|string
    {
        $r = mt_rand(1, array_sum($weights));
        foreach ($weights as $k => $w) { if (($r -= $w) <= 0) return $k; }
        return array_key_first($weights);
    }

    private function complaint(): array
    {
        $c = [['Tardaron mucho en traer mi pedido.', '4421110000'], ['El café estaba frío.', null], ['Faltaban mesas libres en la terraza.', 'cliente@correo.com'], ['La música estaba muy alta.', null]];
        return $c[array_rand($c)];
    }
}
