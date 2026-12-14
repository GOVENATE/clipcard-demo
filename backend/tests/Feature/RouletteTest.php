<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Card;
use App\Models\Page;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Ruleta: el servidor elige el premio según la probabilidad, respeta cada cuánto se puede girar y el negocio entrega con el código.
class RouletteTest extends TestCase
{
    use RefreshDatabase;

    private function setupPage(array $prizes, string $freq = 'day'): Page
    {
        $u = User::create(['name' => 'Ana', 'email' => 'ana@x.mx', 'password' => 'secreto123', 'role' => 'client', 'status' => 'Activo']);
        $a = Account::create(['user_id' => $u->id, 'name' => 'Café Ana']);
        $p = Page::create(['account_id' => $a->id, 'name' => 'Café Ana', 'sections' => ['roulette' => true], 'roulette' => ['frequency' => $freq, 'prizes' => $prizes]]);
        Card::create(['id' => 'TC-0001', 'public_id' => 'PUB001', 'activation_code' => 'ABCD-EFGH-01', 'product' => 'Card', 'chip' => 'Sin NFC', 'lot_id' => 'LOTE-001',
            'status' => 'Activa', 'plan' => 'Máster', 'destination' => 'Mini página', 'page_id' => $p->id, 'account_id' => $a->id, 'activated_at' => now()]);
        return $p;
    }

    public function test_spin_wins_once_per_day_and_owner_redeems(): void
    {
        $p = $this->setupPage([['label' => 'Postre gratis', 'chance' => 100]]);
        $this->getJson('/api/public/r/PUB001?src=qr')->assertJsonPath('page.roulette.slices.0.label', 'Postre gratis');
        $this->getJson('/api/public/r/PUB001/roulette?device=celular-123')->assertJsonPath('canSpin', true);

        $r = $this->postJson('/api/public/r/PUB001/roulette/spin', ['device' => 'celular-123'])->assertOk()->assertJsonPath('won', true)->assertJsonPath('prize', 'Postre gratis');
        $code = $r->json('code');
        $this->assertSame(6, strlen($code));
        $this->postJson('/api/public/r/PUB001/roulette/spin', ['device' => 'celular-123'])->assertStatus(429);
        $this->getJson('/api/public/r/PUB001/roulette?device=celular-123')->assertJsonPath('canSpin', false);

        $this->travel(1)->days();
        $this->postJson('/api/public/r/PUB001/roulette/spin', ['device' => 'celular-123'])->assertOk();

        Sanctum::actingAs(User::where('email', 'ana@x.mx')->first());
        $this->getJson("/api/app/pages/{$p->id}/roulette")->assertOk()->assertJsonPath('winners', 2);
        $this->postJson("/api/app/pages/{$p->id}/roulette/redeem", ['code' => strtolower($code)])->assertOk()->assertJsonPath('prize', 'Postre gratis');
        $this->postJson("/api/app/pages/{$p->id}/roulette/redeem", ['code' => $code])->assertStatus(422);
    }

    public function test_leftover_chance_is_try_again_and_once_means_once(): void
    {
        $this->setupPage([['label' => 'Nada casi', 'chance' => 0], ['label' => 'Raro', 'chance' => 1]], 'once');
        $slices = $this->getJson('/api/public/r/PUB001?src=qr')->json('page.roulette.slices');
        $this->assertSame(['Raro', 'Sigue intentando'], array_column($slices, 'label'));
        $this->postJson('/api/public/r/PUB001/roulette/spin', ['device' => 'celular-999'])->assertOk();
        $this->travel(60)->days();
        $this->postJson('/api/public/r/PUB001/roulette/spin', ['device' => 'celular-999'])->assertStatus(429);
    }

    public function test_owner_saves_whatsapp_channel_and_it_shows_after_spin(): void
    {
        $p = $this->setupPage([['label' => 'Postre gratis', 'chance' => 100]]);
        Sanctum::actingAs(User::where('email', 'ana@x.mx')->first());
        $base = ['name' => 'Café Ana', 'sections' => ['roulette' => true], 'roulette' => ['frequency' => 'day', 'prizes' => [['label' => 'Postre gratis', 'chance' => 100]]]];
        $this->putJson("/api/app/pages/{$p->id}", [...$base, 'channel' => ['url' => 'https://www.tiktok.com/@x', 'afterSpin' => true]])->assertStatus(422);
        $this->putJson("/api/app/pages/{$p->id}", [...$base, 'channel' => ['url' => 'https://whatsapp.com/channel/0029VaAbCdEf', 'afterSpin' => true]])->assertOk()
            ->assertJsonPath('channel.url', 'https://whatsapp.com/channel/0029VaAbCdEf');

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/public/r/PUB001?src=qr')->assertJsonPath('page.channel.url', 'https://whatsapp.com/channel/0029VaAbCdEf')
            ->assertJsonPath('page.channel.afterSpin', true)->assertJsonPath('page.channel.message', Page::CHANNEL_DEFAULT);
    }

    public function test_prize_is_redeemed_only_inside_the_window_the_business_chose(): void
    {
        $p = $this->setupPage([['label' => 'Postre gratis', 'chance' => 100]]);
        $code = $this->postJson('/api/public/r/PUB001/roulette/spin', ['device' => 'celular-123'])->assertOk()
            ->assertJsonPath('redeemFrom', now()->addDay()->startOfDay()->toIso8601String())
            ->assertJsonPath('expiresAt', now()->addDays(3)->endOfDay()->toIso8601String())->json('code');

        Sanctum::actingAs(User::where('email', 'ana@x.mx')->first());
        $this->postJson("/api/app/pages/{$p->id}/roulette/redeem", ['code' => $code])->assertStatus(422)->assertJsonFragment(['code' => ['Este premio se canjea a partir del '.now()->addDay()->format('d/m/Y').'.']]);
        $this->travel(4)->days();
        $this->postJson("/api/app/pages/{$p->id}/roulette/redeem", ['code' => $code])->assertStatus(422);
        $this->travelBack();
        $this->travel(3)->days();
        $this->postJson("/api/app/pages/{$p->id}/roulette/redeem", ['code' => $code])->assertOk();
    }

    public function test_business_can_allow_same_day_redeem(): void
    {
        $p = $this->setupPage([['label' => 'Postre gratis', 'chance' => 100]]);
        Sanctum::actingAs(User::where('email', 'ana@x.mx')->first());
        $this->putJson("/api/app/pages/{$p->id}", ['name' => 'Café Ana', 'sections' => ['roulette' => true], 'roulette' => ['frequency' => 'day', 'redeemAfter' => 0, 'redeemDays' => 1, 'prizes' => [['label' => 'Postre gratis', 'chance' => 100]]]])
            ->assertOk()->assertJsonPath('roulette.redeemAfter', 0)->assertJsonPath('roulette.redeemDays', 1);
        $this->putJson("/api/app/pages/{$p->id}", ['name' => 'Café Ana', 'roulette' => ['redeemAfter' => 9, 'prizes' => []]])->assertStatus(422);
        $this->app['auth']->forgetGuards();
        $code = $this->postJson('/api/public/r/PUB001/roulette/spin', ['device' => 'celular-123'])->json('code');
        Sanctum::actingAs(User::where('email', 'ana@x.mx')->first());
        $this->postJson("/api/app/pages/{$p->id}/roulette/redeem", ['code' => $code])->assertOk();
    }
}
