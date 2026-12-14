<?php

// URLs públicas de ClipCard por entorno.
return [
    // Panel (activar tarjeta, iniciar sesión). Producción: https://app.example.com
    'app_url' => rtrim(env('APP_FRONTEND_URL', 'https://app.example.com'), '/'),
    // Landing de venta. Producción: https://example.com
    'site_url' => rtrim(env('APP_SITE_URL', 'https://example.com'), '/'),
    // Correo que recibe el aviso de cada interesado de la MiniWeb de prueba (/prueba). Vacío = solo se ven en el panel.
    'leads_email' => env('LEADS_EMAIL'),
    // Versión del sistema (archivo backend/VERSION) y commit subido (GIT_SHA al construir la imagen). Las muestra /api/version.
    'commit' => env('GIT_SHA'),
    'built_at' => env('BUILD_DATE'),
    // Dónde quedó el panel compilado (su version.json dice qué versión del panel se subió).
    'panel_dist' => env('PANEL_DIST', '/srv/panel'),
    // Demo pública (instancia aparte, demo.test): entrada con un clic como el negocio de ejemplo y datos que se
    // reinician cada `minutes`. Solo en su propio servidor: el reinicio borra la base y los archivos subidos.
    'demo' => [
        'enabled' => (bool) env('DEMO_MODE', false),
        'minutes' => max(5, (int) env('DEMO_RESET_MINUTES', 20)),
        'whatsapp' => env('DEMO_WHATSAPP', '520000000000'),
    ],
    // Seguridad: duración de las sesiones (en horas).
    'session_hours_admin' => (int) env('SESSION_HOURS_ADMIN', 12),
    'session_hours_user' => (int) env('SESSION_HOURS_USER', 24 * 30),
    // Bloqueo por contraseñas incorrectas.
    'login_max_attempts' => 5,
    'login_lock_minutes' => 15,
];
