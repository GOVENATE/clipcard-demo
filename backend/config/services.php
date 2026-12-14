<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    // Asistente IA del menú público. Sin clave queda apagado. Sirve cualquier API con formato de OpenAI:
    // OpenAI (https://api.openai.com/v1), Groq gratis (https://api.groq.com/openai/v1) o Gemini (https://generativelanguage.googleapis.com/v1beta/openai).
    // Groq (gratis) va primero; cuando se acaba su cuota o falla, el asistente pasa solo a OpenAI (ver App\Services\MenuAssistant).
    'groq' => [
        'key' => env('GROQ_API_KEY'),
        'model' => env('GROQ_MODEL', 'openai/gpt-oss-120b'),
        'fallback_model' => env('GROQ_FALLBACK_MODEL', 'openai/gpt-oss-20b'),
        'url' => env('GROQ_BASE_URL', 'https://api.groq.com/openai/v1'),
    ],
    'openai' => [
        'key' => env('OPENAI_API_KEY'),
        'model' => env('OPENAI_MODEL', 'gpt-4o-mini'),
        'url' => env('OPENAI_BASE_URL', 'https://api.openai.com/v1'),
        // Modelo de respaldo cuando el principal se queda sin cuota (en Groq cada modelo tiene su propia cuota).
        'fallback_model' => env('OPENAI_FALLBACK_MODEL'),
        // Límite de preguntas por día: por persona (misma red) en cada negocio, y por negocio en total.
        'daily_per_person' => (int) env('AI_DAILY_PER_PERSON', 60),
        'daily_per_business' => (int) env('AI_DAILY_PER_BUSINESS', 800),
    ],

    // Buscador de negocios (Places API New). Sin clave, el cliente pega el enlace de su negocio.
    'google_places' => [
        'key' => env('GOOGLE_PLACES_KEY'),
        // Ciudad preferida cuando no se escribe zona: "lat,lng,radio_en_metros" (Querétaro por el piloto). Vacío = sin preferencia.
        'bias' => env('GOOGLE_PLACES_BIAS', '20.5888,-100.3899,30000'),
    ],

    // Facebook (opcional): con una app de Meta se puede traer la portada de la página del negocio.
    // La foto de perfil de la página no necesita llave.
    'facebook' => [
        'app_id' => env('FACEBOOK_APP_ID'),
        'app_secret' => env('FACEBOOK_APP_SECRET'),
    ],

    // WhatsApp Business Cloud API (Meta): manda la clave de activación al cliente. Sin token queda apagado.
    // App Android que lee notificaciones del teléfono y las manda al panel admin.
    'notifications' => [
        'device_token' => env('NOTIFICATIONS_DEVICE_TOKEN'),
    ],
    // Servicio "reviews" (Docker) que recolecta las reseñas de Google. Habla con la API con este token.
    'reviews' => [
        'worker_token' => env('REVIEWS_WORKER_TOKEN'),
        'min_interval_minutes' => (int) env('REVIEWS_MIN_INTERVAL_MIN', 15),
        // Cada cuánto se recorre la lista completa de reseñas (trae las más nuevas con su fecha exacta).
        'full_every_hours' => (int) env('REVIEWS_FULL_EVERY_HOURS', 6),
    ],

    'whatsapp' => [
        'token' => env('WHATSAPP_TOKEN'),
        'phone_id' => env('WHATSAPP_PHONE_ID'),
        'template' => env('WHATSAPP_TEMPLATE', 'clave_activacion'),
        'language' => env('WHATSAPP_LANGUAGE', 'es_MX'),
        'version' => env('WHATSAPP_API_VERSION', 'v21.0'),
        'loyalty_template' => env('WHATSAPP_LOYALTY_TEMPLATE', 'tarjeta_lealtad'),
    ],


    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],


    // Instagram del negocio (API oficial de Meta, "Instagram API con inicio de sesión de Instagram").
    'instagram' => [
        'client_id' => env('INSTAGRAM_CLIENT_ID'),
        'client_secret' => env('INSTAGRAM_CLIENT_SECRET'),
        'redirect' => env('INSTAGRAM_REDIRECT_URI'),
    ],

];
