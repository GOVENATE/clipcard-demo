<?php

namespace Tests\Feature;

use App\Models\GoogleReview;
use App\Models\Page;
use App\Services\ReviewSync;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

// Piloto: de las reseñas guardadas del negocio solo se muestran las 10 más recientes.
class LatestReviewsTest extends TestCase
{
    use RefreshDatabase;

    public function test_shows_only_the_ten_newest_reviews(): void
    {
        $page = Page::create(Page::fromInput(['name' => 'Café Luna']));
        foreach (range(1, 25) as $i) {
            GoogleReview::create(['page_id' => $page->id, 'review_id' => "r$i", 'rating' => 5, 'author' => "Cliente $i", 'published_at' => now()->subDays(30 - $i)]);
        }
        $reviews = ReviewSync::forPage($page)['reviews'];
        $this->assertCount(10, $reviews);
        $this->assertSame('Cliente 25', $reviews[0]['author']);   // la más nueva primero
        $this->assertSame('Cliente 16', $reviews[9]['author']);
    }

    public function test_relative_google_dates_become_real_dates(): void
    {
        $this->travelTo(now()->setDate(2026, 11, 23)->setTime(12, 0));
        $this->assertSame('2026-11-21', ReviewSync::fromRelative('hace 2 días')->toDateString());
        $this->assertSame('2026-11-02', ReviewSync::fromRelative('3 weeks ago')->toDateString());
        $this->assertSame('2026-10-23', ReviewSync::fromRelative('Hace un mes')->toDateString());
        $this->assertSame('2025-11-23', ReviewSync::fromRelative('a year ago')->toDateString());
        $this->assertSame('2026-11-23', ReviewSync::fromRelative('Editado hace 5 horas')->toDateString());
        $this->assertNull(ReviewSync::fromRelative(''));
    }

    // Una reseña nueva que llega en la revisión rápida (solo con "hace 1 hora") sale primera, arriba de las viejas.
    public function test_quick_review_without_exact_date_is_shown_first(): void
    {
        $page = Page::create(Page::fromInput(['name' => 'Café Luna']));
        foreach (range(1, 12) as $i) GoogleReview::create(['page_id' => $page->id, 'review_id' => "old$i", 'rating' => 4, 'author' => "Viejo $i", 'published_at' => now()->subMonths($i)]);
        $row = ReviewSync::normalize(['review_id' => 'nueva', 'Name' => 'Ana', 'Rating' => 5, 'Description' => '¡Excelente!', 'When' => 'hace 1 hora']);
        unset($row['approx']);
        GoogleReview::create([...$row, 'page_id' => $page->id]);
        $reviews = ReviewSync::forPage($page)['reviews'];
        $this->assertCount(10, $reviews);
        $this->assertSame('Ana', $reviews[0]['author']);
    }

    public function test_full_scan_runs_every_six_hours(): void
    {
        $page = Page::create([...Page::fromInput(['name' => 'Café Luna', 'placeId' => 'ChIJabcdefghij12345']), 'google_address' => 'Av. Juárez 10, Centro, 76000 Querétaro, Qro.']);
        $page->update(['reviews_full_at' => now()->subHours(7), 'reviews_synced_at' => now()->subHour()]);
        $this->assertSame('full', ReviewSync::claim('w1')['mode']);

        $page->update(['reviews_full_at' => now()->subHours(2), 'reviews_synced_at' => now()->subHour(), 'reviews_claimed_at' => null]);
        $this->assertSame('quick', ReviewSync::claim('w1')['mode']);
    }

    // "hace 2 semanas" no mueve la fecha en cada revisión (si no, el reporte la contaría como nueva otra vez); la exacta sí la corrige.
    public function test_relative_date_stays_put_and_exact_date_wins(): void
    {
        $page = Page::create([...Page::fromInput(['name' => 'Café Luna', 'placeId' => 'ChIJabcdefghij12345']), 'google_address' => 'Av. Juárez 10, 76000 Querétaro']);
        $place = fn (array $review) => [['place_id' => 'ChIJabcdefghij12345', 'title' => 'Café Luna', 'user_reviews' => [$review]]];
        $quick = ['review_id' => 'r1', 'Name' => 'Ana', 'Rating' => 5, 'When' => 'hace 2 semanas'];

        $this->travelTo(now()->setDate(2026, 11, 1)->setTime(12, 0));
        ReviewSync::import($page, $place($quick), 'quick');
        $first = GoogleReview::where('review_id', 'r1')->value('published_at');
        $this->assertSame('2026-10-18', \Carbon\Carbon::parse($first)->toDateString());

        $this->travelTo(now()->setDate(2026, 11, 6)->setTime(12, 0));
        ReviewSync::import($page->fresh(), $place($quick), 'quick');
        $this->assertSame('2026-10-18', \Carbon\Carbon::parse(GoogleReview::where('review_id', 'r1')->value('published_at'))->toDateString());

        ReviewSync::import($page->fresh(), $place([...$quick, 'published_at' => '2026-10-20T09:00:00Z']), 'full');
        $this->assertSame('2026-10-20', \Carbon\Carbon::parse(GoogleReview::where('review_id', 'r1')->value('published_at'))->toDateString());
        $this->assertSame(1, GoogleReview::count());
    }
}
