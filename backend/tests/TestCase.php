<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Http;

abstract class TestCase extends BaseTestCase
{
    /**
     * Las pruebas nunca salen a internet: sin llaves reales (Google, WhatsApp, Stripe, Safe Browsing) y cualquier
     * llamada HTTP no simulada con Http::fake hace fallar la prueba. Cada prueba que necesita un servicio lo simula.
     */
    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.google_places.key' => null, 'services.whatsapp.token' => null, 'services.whatsapp.phone_id' => null,
            'catalog.stripe.secret' => null, 'catalog.stripe.webhook_secret' => null, 'linkguard.safe_browsing_key' => null,
        ]);
        Http::preventStrayRequests();
    }
}
