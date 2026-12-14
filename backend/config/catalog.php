<?php

// Catálogo de la tienda: ÚNICA fuente de productos y precios (MXN, más IVA, envío aparte).
// La forma sigue el contrato de la landing oficial (repo clipcard-landing, docs/API_CONTRACT.md).
return [
    'currency' => 'MXN',
    'note' => 'Más IVA. Envío e IVA no incluidos; el envío se cobra aparte.',
    'promo_limited' => false,

    // Mientras sea false, POST /api/shop/orders responde "Próximamente" (503) y no guarda nada.
    'checkout_enabled' => (bool) env('SHOP_CHECKOUT_ENABLED', false),

    'products' => [
        ['id' => 'individual', 'name' => 'ClipCard Individual', 'price' => 250, 'badge' => 'Oferta', 'card_multiplier' => 1,
            'subtitle' => '1 tarjeta NFC + QR, acceso a example.com, destino configurable y cambiable',
            'description' => '1 tarjeta inteligente NFC + QR de alta durabilidad lista para usar.'],
        ['id' => 'pack-3', 'name' => 'Paquete 3 tarjetas', 'price' => 900, 'badge' => null, 'card_multiplier' => 3,
            'subtitle' => 'Ideal para varios puntos o sucursales',
            'description' => '3 tarjetas NFC + QR con acceso a example.com para tu equipo o sedes.'],
        ['id' => 'adicional', 'name' => 'Tarjeta adicional', 'price' => 60, 'badge' => null, 'card_multiplier' => 1,
            'subtitle' => 'Una ClipCard más para otra caja, mesa o empleado',
            'description' => 'Tarjeta NFC + QR extra ligada a la misma sucursal.'],
        ['id' => 'cartel', 'name' => 'ClipSticker (20 piezas)', 'price' => 100, 'badge' => null, 'card_multiplier' => 1,
            'subtitle' => 'Stickers con QR para mesa o mostrador',
            'description' => 'Paquete de 20 stickers con QR dinámico: los pegas en mesas y mostradores y tus clientes se conectan.'],
    ],

    // Personalización: por tarjeta física (el paquete de 3 cuenta como 3).
    'personalization_unit_cost' => 50,

    // Pasarela de pagos (Stripe). Se llena cuando se active el cobro en línea.
    'stripe' => [
        'secret' => env('STRIPE_SECRET'),
        'webhook_secret' => env('STRIPE_WEBHOOK_SECRET'),
        'success_url' => env('SHOP_SUCCESS_URL', 'https://example.com/?pedido=ok'),
        'cancel_url' => env('SHOP_CANCEL_URL', 'https://example.com/?pedido=cancelado'),
        // Panel del cliente: a dónde vuelve Stripe después de comprar un plan.
        'panel_url' => env('APP_FRONTEND_URL', 'https://example.com'),
    ],

    // Planes de servicio por sucursal: mensualidad (MXN, IVA incluido) que cobra Stripe como suscripción.
    // Sin cargo de activación: la primera suscripción de cada cuenta tiene el primer mes gratis (trial_days).
    'plans' => [
        'monthly' => ['Máster' => 299, 'Plus' => 599],
        'trial_days' => 30,
        // Piloto: cada negocio tiene sus 30 días, pero ninguno que empezó antes de esta fecha se pausa antes de ella
        // (la primera semana de enero se les visita para contratar). Vacío = solo los 30 días.
        'pilot_ends' => env('PILOT_ENDS', '2027-01-07'),
        // Oferta para quien cancela: plan anual con 30% de descuento, se cobra el año completo de una vez.
        'annual_offer' => ['Máster' => 2499, 'Plus' => 4999, 'discount' => 30],
        // Negocios con más de 10 sucursales: descuento a cotizar por WhatsApp.
        'volume_discount_from' => 10,
    ],
];
