<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Card;
use App\Models\LoyaltyStamp;
use App\Models\Page;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Tarjeta de lealtad digital: el cliente se une con su WhatsApp, el negocio escanea su tarjeta y suma sellos o canjea.
class LoyaltyTest extends TestCase
{
    use RefreshDatabase;

    private function setupPage(string $email = 'ana@x.mx', string $pub = 'PUB001'): array
    {
        $u = User::create(['name' => 'Ana', 'email' => $email, 'password' => 'secreto123', 'role' => 'client', 'status' => 'Activo']);
        $a = Account::create(['user_id' => $u->id, 'name' => 'Café Ana']);
        $p = Page::create(['account_id' => $a->id, 'name' => 'Café Ana', 'sections' => ['loyalty' => true], 'loyalty' => ['goal' => 5, 'reward' => 'Café gratis', 'pin' => '1234']]);
        Card::create(['id' => 'TC-'.substr($pub, -4), 'public_id' => $pub, 'activation_code' => 'ABCD-EFGH-'.substr($pub, -2), 'product' => 'Card', 'chip' => 'Sin NFC', 'lot_id' => 'LOTE-001',
            'status' => 'Activa', 'plan' => 'Máster', 'destination' => 'Mini página', 'page_id' => $p->id, 'account_id' => $a->id, 'activated_at' => now()]);
        return [$u, $p];
    }

    public function test_customer_joins_and_rejoin_keeps_same_card(): void
    {
        $this->setupPage();
        $r = $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'Luis', 'phone' => '442 123 4567'])->assertOk();
        $token = $r->json('token');
        $this->assertSame(2, $r->json('welcome'));
        $this->assertSame(12, strlen($token));
        $this->assertFalse($r->json('whatsappSent'));
        $this->assertStringContainsString("/r/PUB001/lealtad/{$token}", $r->json('url'));
        $again = $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'Luis R', 'phone' => '+52 4421234567'])->assertOk();
        $this->assertSame($token, $again->json('token'));
        $this->assertSame(0, $again->json('welcome'));
        $this->assertSame(1, LoyaltyStamp::count());

        $this->getJson("/api/public/r/PUB001/loyalty/card/{$token}")->assertOk()
            ->assertJson(['stamps' => 2, 'goal' => 5, 'reward' => 'Café gratis', 'level' => ['key' => 'bronce', 'next' => 'Plata', 'toNext' => 1], 'community' => null, 'member' => ['name' => 'Luis R', 'phone' => '4567']]);
        $this->getJson('/api/public/r/PUB001/loyalty/card/NOEXISTE1234')->assertNotFound();
        $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'X', 'phone' => '123'])->assertStatus(422);
    }

    public function test_owner_scans_stamps_with_cooldown_and_redeems(): void
    {
        [$u, $p] = $this->setupPage();
        $token = $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'Luis', 'phone' => '4421234567'])->json('token');
        Sanctum::actingAs($u);
        $this->getJson("/api/app/pages/{$p->id}/loyalty/scan/".strtolower($token))->assertOk()->assertJson(['name' => 'Luis', 'stamps' => 2, 'canStamp' => true]);
        $this->postJson("/api/app/pages/{$p->id}/loyalty/{$token}/stamp")->assertOk()->assertJson(['stamps' => 3, 'canStamp' => false]);
        $this->postJson("/api/app/pages/{$p->id}/loyalty/{$token}/stamp")->assertStatus(422);
        $this->postJson("/api/app/pages/{$p->id}/loyalty/{$token}/redeem")->assertStatus(422);
        $this->travel(7)->hours();
        $this->postJson("/api/app/pages/{$p->id}/loyalty/{$token}/stamp")->assertOk();
        $this->travel(7)->hours();
        $this->postJson("/api/app/pages/{$p->id}/loyalty/{$token}/stamp")->assertOk()->assertJson(['stamps' => 5, 'complete' => true]);
        $this->postJson("/api/app/pages/{$p->id}/loyalty/{$token}/redeem")->assertOk()->assertJson(['stamps' => 0, 'rewards' => 1, 'levelUp' => 'Plata', 'level' => ['key' => 'plata', 'next' => 'Oro', 'toNext' => 2]]);
        $this->getJson("/api/app/pages/{$p->id}/loyalty")->assertOk()->assertJsonPath('totals.members', 1)->assertJsonPath('members.0.rewards', 1);
    }

    public function test_owner_cannot_scan_another_business_card(): void
    {
        $this->setupPage();
        $token = $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'Luis', 'phone' => '4421234567'])->json('token');
        [$u2, $p2] = $this->setupPage('beto@x.mx', 'PUB002');
        Sanctum::actingAs($u2);
        $this->getJson("/api/app/pages/{$p2->id}/loyalty/scan/{$token}")->assertNotFound();
        $this->postJson("/api/app/pages/{$p2->id}/loyalty/{$token}/stamp")->assertNotFound();
        $p1 = Page::where('id', '!=', $p2->id)->first();
        $this->getJson("/api/app/pages/{$p1->id}/loyalty")->assertNotFound();
    }

    public function test_settings_and_turning_off_hides_the_card(): void
    {
        [$u, $p] = $this->setupPage();
        $token = $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'Luis', 'phone' => '4421234567'])->json('token');
        Sanctum::actingAs($u);
        $this->putJson("/api/app/pages/{$p->id}/loyalty", ['on' => true, 'goal' => 3, 'reward' => 'Postre'])->assertStatus(422);
        $this->putJson("/api/app/pages/{$p->id}/loyalty", ['on' => true, 'goal' => 10, 'reward' => 'Postre', 'community' => 'https://ejemplo.com/x'])->assertStatus(422)->assertJsonValidationErrors('community');
        $this->putJson("/api/app/pages/{$p->id}/loyalty", ['on' => true, 'goal' => 10, 'reward' => 'Postre', 'community' => 'https://chat.whatsapp.com/AbC123xyz'])->assertOk()->assertJson(['goal' => 10, 'reward' => 'Postre', 'publicId' => 'PUB001']);
        $this->getJson("/api/public/r/PUB001/loyalty/card/{$token}")->assertOk()->assertJson(['goal' => 10, 'community' => 'https://chat.whatsapp.com/AbC123xyz'])->assertJsonMissingPath('pin');
        $this->putJson("/api/app/pages/{$p->id}/loyalty", ['on' => false, 'goal' => 10, 'reward' => 'Postre'])->assertOk();
        // En pausa: el cliente sigue viendo su tarjeta y sus sellos, pero no se puede unir nadie ni sumar sellos.
        $this->getJson("/api/public/r/PUB001/loyalty/card/{$token}")->assertOk()->assertJson(['paused' => true, 'stamps' => 2]);
        $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'Otra', 'phone' => '4429999999'])->assertNotFound();
        $this->postJson("/api/app/pages/{$p->id}/loyalty/{$token}/stamp")->assertStatus(422)->assertJsonPath('message', 'Tu tarjeta de lealtad está en pausa. Actívala para sumar sellos.');
    }

    public function test_summary_includes_modules(): void
    {
        [$u] = $this->setupPage();
        $token = $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'Luis', 'phone' => '4421234567'])->json('token');
        Sanctum::actingAs($u);
        $this->postJson("/api/app/pages/1/loyalty/{$token}/stamp")->assertOk();
        $this->getJson('/api/app/summary')->assertOk()
            ->assertJsonPath('modules.loyalty', ['on' => true, 'members' => 1, 'activeMonth' => 1, 'rewards' => 0])
            ->assertJsonPath('modules.menu.on', false)->assertJsonPath('modules.opinions.month', 0)->assertJsonPath('modules.pages', 1);
    }

    public function test_levels_go_up_with_full_cards(): void
    {
        [$u, $p] = $this->setupPage();
        $token = $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'Luis', 'phone' => '4421234567'])->json('token');
        Sanctum::actingAs($u);
        $ups = [];
        foreach (range(1, 3) as $i) {
            LoyaltyStamp::where('token', $token)->update(['stamps' => 5]);
            $ups[] = $this->postJson("/api/app/pages/{$p->id}/loyalty/{$token}/redeem")->assertOk()->json('levelUp');
        }
        $this->assertSame(['Plata', null, 'Oro'], $ups);
        $this->getJson("/api/public/r/PUB001/loyalty/card/{$token}")->assertJson(['rewards' => 3, 'level' => ['key' => 'oro', 'next' => null, 'toNext' => 0]]);
    }

    public function test_export_members_csv(): void
    {
        [$u, $p] = $this->setupPage();
        $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'Luis Pérez', 'phone' => '4421234567'])->assertOk();
        Sanctum::actingAs($u);
        $csv = $this->get("/api/app/pages/{$p->id}/loyalty/export")->assertOk()->assertHeader('Content-Type', 'text/csv; charset=UTF-8')->getContent();
        $this->assertStringContainsString('Nombre,WhatsApp,Sellos', $csv);
        $this->assertStringContainsString('"Luis Pérez",+524421234567,2,0,Bronce', $csv);
        [$u2] = $this->setupPage('beto@x.mx', 'PUB002');
        Sanctum::actingAs($u2);
        $this->get("/api/app/pages/{$p->id}/loyalty/export")->assertNotFound();
    }

    public function test_lowering_goal_keeps_extra_stamps_for_next_card(): void
    {
        [$u, $p] = $this->setupPage();
        $token = $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'Luis', 'phone' => '4421234567'])->json('token');
        LoyaltyStamp::where('token', $token)->update(['stamps' => 7]);
        Sanctum::actingAs($u);
        $this->putJson("/api/app/pages/{$p->id}/loyalty", ['on' => true, 'goal' => 5, 'reward' => 'Postre'])->assertOk();
        $this->getJson("/api/public/r/PUB001/loyalty/card/{$token}")->assertJson(['stamps' => 5, 'extra' => 2, 'goal' => 5, 'complete' => true]);
        $this->postJson("/api/app/pages/{$p->id}/loyalty/{$token}/redeem")->assertOk()->assertJson(['stamps' => 2, 'extra' => 0, 'rewards' => 1]);
    }

    public function test_many_customers_on_the_same_wifi_can_join_and_keep_cards_fresh(): void
    {
        $this->setupPage();
        // Alguien navega la mini página antes: no debe gastar el cupo de "Unirme".
        foreach (range(1, 15) as $k) $this->getJson('/api/public/r/PUB001');
        $tokens = [];
        foreach (range(10, 29) as $i) $tokens[] = $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => "Cliente $i", 'phone' => "44200000$i"])->assertOk()->json('token');
        foreach (range(1, 4) as $round) foreach ($tokens as $t) $this->getJson("/api/public/r/PUB001/loyalty/card/$t")->assertOk();
        // Un mismo número no puede martillar el registro.
        foreach (range(1, 5) as $k) $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'X', 'phone' => '4421112233'])->assertOk();
        $this->postJson('/api/public/r/PUB001/loyalty/join', ['name' => 'X', 'phone' => '4421112233'])->assertStatus(429);
    }

    public function test_editing_the_mini_page_keeps_the_community_link(): void
    {
        [$u, $p] = $this->setupPage();
        Sanctum::actingAs($u);
        $link = 'https://chat.whatsapp.com/AbC123xyz';
        $this->putJson("/api/app/pages/{$p->id}/loyalty", ['on' => true, 'goal' => 8, 'reward' => 'Postre', 'community' => $link])->assertOk();
        // El editor de la mini página manda la lealtad sin la Comunidad: no debe borrarla.
        $this->putJson("/api/app/pages/{$p->id}", ['name' => 'Café Ana', 'theme' => 'ocean', 'sections' => ['loyalty' => true], 'loyalty' => ['goal' => 8, 'reward' => 'Postre']])->assertOk();
        $this->getJson("/api/app/pages/{$p->id}/loyalty")->assertJsonPath('settings.community', $link);
        // Quitarla desde Lealtad sí la borra.
        $this->putJson("/api/app/pages/{$p->id}/loyalty", ['on' => true, 'goal' => 8, 'reward' => 'Postre', 'community' => null])->assertOk()->assertJsonPath('community', null);
        // Meta muy corta desde el editor: con los 2 sellos de regalo se llenaría de inmediato.
        $r = $this->putJson("/api/app/pages/{$p->id}", ['name' => 'Café Ana', 'loyalty' => ['goal' => 3, 'reward' => 'Postre']])->assertStatus(422);
        $this->assertSame('La tarjeta de lealtad necesita de 4 a 30 sellos (al unirse ya le regalamos 2).', $r->json('errors')['loyalty.goal'][0]);
    }

    public function test_signup_accepts_old_044_and_045_cell_formats(): void
    {
        foreach (['044 55 1234 5678' => 'a', '045 (55) 1234-5679' => 'b'] as $phone => $k) {
            $this->postJson('/api/auth/register', ['name' => 'Don Pepe', 'email' => "pepe$k@x.mx", 'phone' => $phone, 'password' => 'secreto1234', 'terms' => true])->assertOk();
        }
        $this->assertSame(['525512345678', '525512345679'], User::whereIn('email', ['pepea@x.mx', 'pepeb@x.mx'])->orderBy('email')->pluck('phone')->all());
    }
}
