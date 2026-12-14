<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Feedback;
use App\Models\GoogleReview;
use App\Models\Page;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Opiniones en una sola lista: Google, las malas recuperadas por ClipCard y las buenas que llegaron a Google.
class OpinionsTest extends TestCase
{
    use RefreshDatabase;

    private Page $page;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.google_places.key' => null]);
        $this->postJson('/api/auth/register', ['name' => 'Yo', 'email' => 'yo@x.mx', 'phone' => '5512345678', 'password' => 'secreto123', 'terms' => true])->assertOk();
        $u = User::where('email', 'yo@x.mx')->first();
        Sanctum::actingAs($u);
        $acc = Account::updateOrCreate(['user_id' => $u->id], ['name' => 'Yo', 'plan' => 'Máster']);
        $this->page = Page::create([...Page::fromInput(['name' => 'Café', 'sections' => ['reviews' => true]]), 'place_id' => 'P1', 'account_id' => $acc->id, 'reviews_synced_at' => now()]);
    }

    private function feedback(int $rating, bool $toGoogle, ?string $comment = null, $at = null): Feedback
    {
        return Feedback::create(['page_id' => $this->page->id, 'rating' => $rating, 'to_google' => $toGoogle, 'comment' => $comment, 'created_at' => $at ?? now()->subDays(2)]);
    }

    private function google(string $id, int $rating, $at, string $text = 'Muy bien'): void
    {
        GoogleReview::create(['page_id' => $this->page->id, 'review_id' => $id, 'author' => 'Ana', 'rating' => $rating, 'text' => $text, 'published_at' => $at, 'first_seen_at' => $at]);
    }

    public function test_good_survey_that_went_to_google_becomes_its_google_review(): void
    {
        $f = $this->feedback(5, true, null, now()->subDays(2));
        $this->google('g-match', 5, $f->created_at->copy()->addHours(2));
        $this->google('g-old', 5, now()->subMonths(3), 'Reseña vieja');
        $this->feedback(5, true, null, now()->subDays(10)); // sin reseña asociada

        $res = $this->getJson("/api/app/pages/{$this->page->id}/opinions")->assertOk()->json();
        $this->assertCount(2, $res['items']);
        $this->assertSame(['google', 'google'], array_column($res['items'], 'kind'));
        $this->assertTrue(collect($res['items'])->firstWhere('id', 'g-match')['viaClip']);
        $this->assertFalse(collect($res['items'])->firstWhere('id', 'g-old')['viaClip']);
        $this->assertSame(2, $res['clip']['sentToGoogle']);
        $this->assertSame(1, $res['clip']['matched']);
    }

    public function test_bad_private_survey_is_recovered_and_filters_work(): void
    {
        $this->feedback(2, false, 'Tardaron mucho');
        $this->feedback(3, true, 'Regular');
        $this->google('g1', 5, now()->subDay());

        $res = $this->getJson("/api/app/pages/{$this->page->id}/opinions")->assertOk()->json();
        $kinds = collect($res['items'])->pluck('kind', 'text');
        $this->assertSame('recovered', $kinds['Tardaron mucho']);
        $this->assertSame('clip_public', $kinds['Regular']);
        $this->assertSame(1, $res['clip']['recovered']);

        $this->assertSame(['google'], array_column($this->getJson("/api/app/pages/{$this->page->id}/opinions?filter=google")->json('items'), 'kind'));
        $this->assertSame(['recovered'], array_column($this->getJson("/api/app/pages/{$this->page->id}/opinions?filter=recovered")->json('items'), 'kind'));
        $this->assertCount(2, $this->getJson("/api/app/pages/{$this->page->id}/opinions?filter=low")->json('items'));
        $this->getJson("/api/app/pages/{$this->page->id}/opinions?filter=otra")->assertStatus(422);
    }

    public function test_client_cannot_see_other_accounts(): void
    {
        $other = Page::create([...Page::fromInput(['name' => 'Ajeno']), 'account_id' => null]);
        $this->getJson("/api/app/pages/{$other->id}/opinions")->assertStatus(404);
    }

    public function test_each_business_only_shows_its_own_opinions(): void
    {
        $second = Page::create([...Page::fromInput(['name' => 'Café Sucursal']), 'place_id' => 'P2', 'account_id' => $this->page->account_id,
            'google_address' => 'Av. Juriquilla 101, Juriquilla, 76226 Santiago de Querétaro, Qro., México', 'google_rating' => 4.6]);
        $this->google('g-main', 5, now()->subDay(), 'De la principal');
        GoogleReview::create(['page_id' => $second->id, 'review_id' => 'g-second', 'author' => 'Beto', 'rating' => 4, 'text' => 'De la sucursal', 'published_at' => now()->subDay()]);
        $this->feedback(2, false, 'Queja principal');
        Feedback::create(['page_id' => $second->id, 'rating' => 1, 'to_google' => false, 'comment' => 'Queja sucursal', 'created_at' => now()->subDay()]);

        $main = collect($this->getJson("/api/app/pages/{$this->page->id}/opinions")->json('items'))->pluck('text')->all();
        $branch = collect($this->getJson("/api/app/pages/{$second->id}/opinions")->json('items'))->pluck('text')->all();
        $this->assertEqualsCanonicalizing(['De la principal', 'Queja principal'], $main);
        $this->assertEqualsCanonicalizing(['De la sucursal', 'Queja sucursal'], $branch);

        $pages = collect($this->getJson('/api/app/feedback')->json('pages'))->keyBy('name');
        $this->assertSame('Juriquilla, Santiago de Querétaro', $pages['Café Sucursal']['address']);
        $this->assertSame(1, $pages['Café Sucursal']['recovered']);
        $this->assertSame(4.6, $pages['Café Sucursal']['rating']);
    }

    public function test_shows_the_card_public_id_not_the_lot_number(): void
    {
        \App\Models\Card::create(['id' => 'TC-0021', 'public_id' => 'U7GNES', 'activation_code' => 'X', 'product' => 'Card', 'chip' => 'NTAG215', 'lot_id' => 'LOTE-001', 'status' => 'Activa']);
        Feedback::create(['page_id' => $this->page->id, 'card_id' => 'TC-0021', 'rating' => 2, 'to_google' => false, 'comment' => 'Lento', 'created_at' => now()]);
        $this->assertSame('U7GNES', $this->getJson("/api/app/pages/{$this->page->id}/opinions")->json('items.0.card'));
    }
}
