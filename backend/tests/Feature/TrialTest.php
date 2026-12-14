<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Card;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Prueba gratis de 30 días desde que se activa la tarjeta, aunque no tenga cuenta. Después, sin registrarse, se pausa.
class TrialTest extends TestCase
{
    use RefreshDatabase;

    private function active(array $extra = []): Card
    {
        return Card::create(['id' => 'TC-0001', 'public_id' => 'PUB001', 'activation_code' => 'ABCD-EFGH-01', 'product' => 'Card', 'chip' => 'NTAG215',
            'lot_id' => 'LOTE-001', 'status' => 'Activa', 'uid' => '04:AA:BB:01', 'plan' => 'Máster', 'destination' => 'WiFi', 'wifi_ssid' => 'Cafe', 'wifi_password' => 'clave123',
            'activated_at' => now(), ...$extra]);
    }

    private function register(): User
    {
        $this->postJson('/api/auth/register', ['phone' => '5587654321', 'name' => 'Nuevo', 'email' => 'n@x.mx', 'password' => 'secreto123', 'terms' => true])->assertOk();
        $u = User::where('email', 'n@x.mx')->first();
        Sanctum::actingAs($u);
        return $u;
    }

    public function test_a_card_without_account_works_29_days_and_pauses_on_day_31(): void
    {
        $this->active();
        $this->travel(29)->days();
        $this->getJson('/api/public/r/PUB001?src=qr')->assertJsonPath('kind', 'wifi');
        $this->travel(2)->days();
        $this->getJson('/api/public/r/PUB001?src=qr')->assertJsonPath('kind', 'inactive')
            ->assertJsonPath('card.status', 'Pausada')->assertJsonPath('card.hasOwner', false);
    }

    public function test_registering_later_does_not_restart_the_30_days(): void
    {
        $this->active();
        $this->travel(25)->days();
        $u = $this->register();
        $this->postJson('/api/app/claim', ['code' => 'ABCD-EFGH-01'])->assertOk();
        $acc = Account::where('user_id', $u->id)->first();
        $this->assertSame(5, (int) round(now()->diffInDays($acc->freeUntil(), false)));
        $this->getJson('/api/public/r/PUB001?src=qr')->assertJsonPath('kind', 'wifi');
        $this->travel(6)->days();
        $this->getJson('/api/public/r/PUB001?src=qr')->assertJsonPath('card.status', 'Pausada')->assertJsonPath('card.hasOwner', true);
    }

    public function test_a_paused_card_can_be_claimed_and_works_again_once_stripe_has_the_card(): void
    {
        $this->active();
        $this->travel(40)->days();
        $u = $this->register();
        $this->postJson('/api/app/claim', ['code' => 'ABCD-EFGH-01'])->assertOk();
        $this->getJson('/api/public/r/PUB001?src=qr')->assertJsonPath('card.status', 'Pausada');
        Account::where('user_id', $u->id)->update(['stripe_subscription_id' => 'sub_test']);
        $this->getJson('/api/public/r/PUB001?src=qr')->assertJsonPath('kind', 'wifi');
    }

    public function test_plan_label_follows_cards_and_stripe(): void
    {
        $u = $this->register();
        $label = fn () => $this->getJson('/api/app/summary')->json('planStatus.label');
        $this->assertSame('Sin plan activo', $label());

        $this->active();
        $this->postJson('/api/app/claim', ['code' => 'ABCD-EFGH-01'])->assertOk();
        $this->assertSame('ClipMáster · prueba piloto', $label());

        $acc = Account::where('user_id', $u->id)->first();
        \App\Models\Subscription::create(['account_id' => $acc->id, 'plan' => 'Máster', 'status' => 'Activa', 'start_at' => now()->toDateString(), 'renewal_at' => now()->addMonth()->toDateString()]);
        $this->assertSame('ClipMáster', $label());
        \App\Models\Subscription::where('account_id', $acc->id)->update(['status' => 'Pago pendiente']);
        $this->assertSame('ClipMáster · pago pendiente', $label());

        \App\Models\Subscription::where('account_id', $acc->id)->delete();
        $this->travel(31)->days();
        $this->assertSame('ClipMáster · en pausa', $label());
    }
}
