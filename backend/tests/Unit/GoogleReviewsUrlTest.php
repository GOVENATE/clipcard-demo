<?php

namespace Tests\Unit;

use App\Services\ReviewSync;
use PHPUnit\Framework\TestCase;

// "Ver todas en Google": siempre debe abrir las reseñas del negocio exacto, tenga o no los datos del servicio.
class GoogleReviewsUrlTest extends TestCase
{
    public function test_place_id_opens_the_official_reviews_list(): void
    {
        $this->assertSame('https://search.google.com/local/reviews?placeid=ChIJbRjyX5wM04URoMQQCjAEjzQ', ReviewSync::reviewsUrl('ChIJbRjyX5wM04URoMQQCjAEjzQ'));
    }

    public function test_place_id_wins_over_cid_and_name(): void
    {
        $this->assertSame('https://search.google.com/local/reviews?placeid=ChIJZZ24LcKf04URO2_6oQAgNOo', ReviewSync::reviewsUrl('ChIJZZ24LcKf04URO2_6oQAgNOo', '16876148890753724219', 'Blu Coffee'));
    }

    public function test_without_place_id_uses_the_cid(): void
    {
        $this->assertSame('https://maps.google.com/?cid=16876148890753724219', ReviewSync::reviewsUrl(null, '16876148890753724219'));
        $this->assertSame('https://maps.google.com/?cid=123', ReviewSync::reviewsUrl('', ' 123 '));
    }

    public function test_without_ids_searches_name_and_address(): void
    {
        $this->assertSame('https://www.google.com/maps/search/?api=1&query=Tiendas%20Neto%2C%20San%20Juan%20del%20R%C3%ADo',
            ReviewSync::reviewsUrl(null, null, 'Tiendas Neto', 'San Juan del Río'));
        $this->assertSame('https://www.google.com/maps/search/?api=1&query=Tiendas%20Neto', ReviewSync::reviewsUrl(null, null, 'Tiendas Neto'));
    }

    public function test_nothing_known_gives_no_link(): void
    {
        $this->assertNull(ReviewSync::reviewsUrl(null));
        $this->assertNull(ReviewSync::reviewsUrl('', '', '  ', null));
    }

    public function test_bad_values_are_ignored(): void
    {
        // Un place_id con caracteres raros o un cid que no es número no se usan (se pasa al siguiente método).
        $this->assertSame('https://maps.google.com/?cid=99', ReviewSync::reviewsUrl('x"><script>', '99'));
        $this->assertSame('https://www.google.com/maps/search/?api=1&query=Caf%C3%A9', ReviewSync::reviewsUrl('corto', 'abc', 'Café'));
    }

    public function test_special_characters_are_encoded(): void
    {
        $url = ReviewSync::reviewsUrl(null, null, 'Tacos ¡¡ LALO !! & Hijos', 'Av. 5 #10');
        $this->assertStringStartsWith('https://www.google.com/maps/search/?api=1&query=', $url);
        $this->assertStringNotContainsString(' ', $url);
        $this->assertStringNotContainsString('&H', $url);
        $this->assertStringContainsString('%23', $url);
    }
}
