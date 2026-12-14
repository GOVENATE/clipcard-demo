<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Card;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Mensaje que ve el cliente después de calificar: "Gracias por visitarnos" o el que escriba el negocio.
class WelcomeMessageTest extends TestCase
{
    use RefreshDatabase;

    private function client(): void
    {
        $this->postJson('/api/auth/register', ['phone' => '5512345678', 'name' => 'Cliente', 'email' => 'cliente@ejemplo.com', 'password' => 'secreto123', 'terms' => true])->assertOk();
        $u = User::where('email', 'cliente@ejemplo.com')->first();
        Account::updateOrCreate(['user_id' => $u->id], ['name' => 'Cliente', 'plan' => 'Plus']);
        Sanctum::actingAs($u);
    }

    private function publicPage(int $pageId): array
    {
        Card::firstOrCreate(['id' => 'TC-0001'], ['public_id' => 'AAA111', 'activation_code' => 'X', 'product' => 'Card', 'chip' => 'NTAG215', 'lot_id' => 'LOTE-001', 'status' => 'Activa', 'page_id' => $pageId]);
        return $this->getJson('/api/public/r/AAA111')->assertOk()->json('page');
    }

    public function test_new_page_uses_the_default_message(): void
    {
        $this->client();
        $page = $this->postJson('/api/app/pages', ['name' => 'Café Luna', 'sections' => ['reviews' => true]])->assertOk()->json();
        $this->assertSame('Gracias por visitarnos', $page['welcomeMessage']);
        $this->assertSame('Gracias por visitarnos', $this->publicPage($page['id'])['welcomeMessage']);
    }

    public function test_business_can_edit_the_message_and_blank_restores_the_default(): void
    {
        $this->client();
        $page = $this->postJson('/api/app/pages', ['name' => 'Café Luna', 'sections' => ['reviews' => true], 'welcomeMessage' => '  ¡Vuelve pronto por tu café!  '])->assertOk()->json();
        $this->assertSame('¡Vuelve pronto por tu café!', $page['welcomeMessage']);
        $this->assertSame('¡Vuelve pronto por tu café!', $this->publicPage($page['id'])['welcomeMessage']);

        // Guardar sin el campo (pantallas anteriores) no lo borra.
        $this->putJson('/api/app/pages/'.$page['id'], ['name' => 'Café Luna 2', 'sections' => ['reviews' => true]])->assertOk()->assertJsonPath('welcomeMessage', '¡Vuelve pronto por tu café!');
        // Vacío: vuelve el de siempre.
        $this->putJson('/api/app/pages/'.$page['id'], ['name' => 'Café Luna', 'sections' => ['reviews' => true], 'welcomeMessage' => ''])->assertOk()->assertJsonPath('welcomeMessage', 'Gracias por visitarnos');
        $this->assertSame('Gracias por visitarnos', $this->publicPage($page['id'])['welcomeMessage']);
    }

    public function test_message_is_limited_to_160_characters(): void
    {
        $this->client();
        $this->postJson('/api/app/pages', ['name' => 'Café Luna', 'welcomeMessage' => str_repeat('a', 161)])->assertStatus(422)->assertJsonValidationErrors('welcomeMessage');
    }
}
