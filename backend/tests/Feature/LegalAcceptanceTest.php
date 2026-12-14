<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LegalAcceptanceTest extends TestCase
{
    use RefreshDatabase;

    private array $base = ['name' => 'Cliente', 'email' => 'legal@ejemplo.com', 'password' => 'secreto123'];

    public function test_registration_requires_accepting_terms(): void
    {
        $this->postJson('/api/auth/register', $this->base)->assertStatus(422)->assertJsonValidationErrors('terms');
        $this->postJson('/api/auth/register', ['phone' => '5512345678', ...$this->base, 'terms' => false])->assertStatus(422)->assertJsonValidationErrors('terms');
        $this->assertFalse(User::where('email', 'legal@ejemplo.com')->exists());
    }

    public function test_acceptance_date_version_and_marketing_choice_are_stored(): void
    {
        $this->postJson('/api/auth/register', ['phone' => '5512345678', ...$this->base, 'terms' => true])->assertOk();
        $u = User::firstWhere('email', 'legal@ejemplo.com');
        $this->assertNotNull($u->terms_accepted_at);
        $this->assertSame(config('legal.terms_version'), $u->terms_version);
        $this->assertFalse((bool) $u->marketing_opt_in);

        $this->postJson('/api/auth/register', ['phone' => '5512345678', ...$this->base, 'email' => 'promo@ejemplo.com', 'terms' => true, 'marketing' => true])->assertOk();
        $this->assertTrue((bool) User::firstWhere('email', 'promo@ejemplo.com')->marketing_opt_in);
    }
}
