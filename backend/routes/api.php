<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ClientController;
use App\Http\Controllers\DemoController;
use App\Http\Controllers\LoyaltyController;
use App\Http\Controllers\MenuController;
use App\Http\Controllers\PublicController;
use App\Http\Controllers\SessionController;
use App\Models\SignupLink;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Nota: "throttle:20,1,nombre:" = máximo 20 peticiones por minuto.

// ---------- Demo ----------
Route::get('/demo', [DemoController::class, 'info'])->middleware('throttle:60,1,demoInfo:');
Route::post('/demo/login', [DemoController::class, 'login'])->middleware('throttle:20,1,demoLogin:');

// ---------- Login y registro ----------
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1,login:');
Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:10,1,register:');
Route::post('/auth/forgot', [AuthController::class, 'sendResetLink'])->middleware('throttle:5,1,sendResetLink:');
Route::post('/auth/reset', [AuthController::class, 'resetPassword'])->middleware('throttle:5,1,resetPassword:');

// ---------- Público (lo que ve el cliente del negocio al escanear) ----------
Route::get('/public/r/{publicId}', [PublicController::class, 'scan'])->middleware('throttle:120,1,scan:');
Route::get('/public/activation/{publicId}', [PublicController::class, 'activation'])->middleware('throttle:30,1,activation:');

// Datos de una liga de registro, para mostrar el nombre y logo del negocio en el formulario.
Route::get('/public/signup/{token}', function (string $token) {
    $link = SignupLink::valid($token);
    if (! $link) {
        return response()->json(['message' => 'Esta liga ya se usó o venció. Pide una nueva a ClipCard.'], 404);
    }

    $data = $link->toApi();

    // Si la cuenta ya tiene usuario, no muestro su correo ni su teléfono.
    return [
        'business' => $data['business'],
        'logo' => $data['logo'],
        'ownerName' => $data['ownerName'],
        'email' => $data['hasUser'] ? null : $data['email'],
        'phone' => $data['hasUser'] ? null : $data['phone'],
        'hasUser' => $data['hasUser'],
    ];
})->middleware('throttle:30,1,signup:');

Route::post('/public/r/{publicId}/feedback', [PublicController::class, 'feedback'])->middleware('throttle:20,1,feedback:');
Route::post('/public/r/{publicId}/click', [PublicController::class, 'click'])->middleware('throttle:120,1,click:');
Route::get('/public/r/{publicId}/menu', [PublicController::class, 'menu'])->middleware('throttle:120,1,menu:');
Route::get('/public/r/{publicId}/roulette', [PublicController::class, 'roulette'])->middleware('throttle:60,1,roulette:');
Route::post('/public/r/{publicId}/roulette/spin', [PublicController::class, 'rouletteSpin'])->middleware('throttle:10,1,rouletteSpin:');
Route::post('/public/r/{publicId}/loyalty/join', [PublicController::class, 'loyaltyJoin'])->middleware('throttle:loyalty-join');
Route::get('/public/r/{publicId}/loyalty/card/{token}', [PublicController::class, 'loyaltyCard'])->middleware('throttle:loyalty-card');
Route::get('/public/r/{publicId}/wifi.mobileconfig', [PublicController::class, 'wifiProfile'])->middleware('throttle:30,1,wifiProfile:');
Route::get('/public/r/{publicId}/photo', [PublicController::class, 'photo'])->middleware('throttle:60,1,photo:');
Route::get('/public/files/{name}', [PublicController::class, 'file'])->middleware('throttle:120,1,file:');

// ---------- Con sesión iniciada ----------
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::post('/auth/password', [AuthController::class, 'changePassword'])->middleware('throttle:10,1,changePassword:');
    Route::post('/auth/tour', [AuthController::class, 'tour']);
    Route::get('/auth/me', fn (Request $request) => $request->user()->toApi());

    Route::get('/auth/sessions', [SessionController::class, 'sessions']);
    Route::delete('/auth/sessions', [SessionController::class, 'closeOthers']);
    Route::delete('/auth/sessions/{id}', [SessionController::class, 'closeSession'])->whereNumber('id');

    // ---------- Panel del negocio ----------
    Route::middleware(['client', 'pwd.changed'])->prefix('app')->group(function () {
        Route::get('summary', [ClientController::class, 'summary']);

        // Tarjetas
        Route::get('cards', [ClientController::class, 'cards']);
        Route::get('cards/{publicId}', [ClientController::class, 'card']);
        Route::post('claim', [ClientController::class, 'claim'])->middleware('throttle:10,1,claim:');
        Route::post('cards/{publicId}/setup', [ClientController::class, 'setup']);
        Route::patch('cards/{publicId}', [ClientController::class, 'update']);
        Route::post('cards/{publicId}/status', [ClientController::class, 'setStatus']);
        Route::post('uploads', [ClientController::class, 'upload']);

        // Redes WiFi guardadas
        Route::get('wifi', [ClientController::class, 'wifiNetworks']);
        Route::post('wifi', [ClientController::class, 'createWifiNetwork']);
        Route::put('wifi/{id}', [ClientController::class, 'updateWifiNetwork'])->whereNumber('id');

        // Mini páginas
        Route::get('pages', [ClientController::class, 'pages']);
        Route::post('pages', [ClientController::class, 'createPage']);
        Route::put('pages/{id}', [ClientController::class, 'updatePage'])->whereNumber('id');
        Route::get('pages/{id}/clicks', [ClientController::class, 'clicks'])->whereNumber('id');
        Route::get('pages/{id}/report', [ClientController::class, 'report'])->whereNumber('id');

        // Opiniones y reseñas
        Route::get('feedback', [ClientController::class, 'feedback']);
        Route::get('pages/{id}/opinions', [ClientController::class, 'opinions'])->whereNumber('id');
        Route::get('pages/{id}/google-reviews', [ClientController::class, 'googleReviews'])->whereNumber('id');
        Route::post('pages/{id}/google-reviews/refresh', [ClientController::class, 'googleReviews'])->whereNumber('id');

        // Ruleta
        Route::get('pages/{id}/roulette', [ClientController::class, 'rouletteSpins'])->whereNumber('id');
        Route::post('pages/{id}/roulette/redeem', [ClientController::class, 'rouletteRedeem'])->whereNumber('id');

        // Menú
        Route::get('pages/{id}/menu', [MenuController::class, 'show'])->whereNumber('id');
        Route::put('pages/{id}/menu', [MenuController::class, 'save'])->whereNumber('id');

        // Lealtad
        Route::get('pages/{id}/loyalty', [LoyaltyController::class, 'show'])->whereNumber('id');
        Route::put('pages/{id}/loyalty', [LoyaltyController::class, 'settings'])->whereNumber('id');
        Route::get('pages/{id}/loyalty/export', [LoyaltyController::class, 'export'])->whereNumber('id');
        Route::get('pages/{id}/loyalty/scan/{token}', [LoyaltyController::class, 'scan'])
            ->whereNumber('id')
            ->middleware('throttle:loyalty-panel');
        Route::post('pages/{id}/loyalty/{token}/{action}', [LoyaltyController::class, 'act'])
            ->whereNumber('id')
            ->whereIn('action', ['stamp', 'redeem'])
            ->middleware('throttle:loyalty-panel');

        // Ajustes de la cuenta
        Route::get('settings', [ClientController::class, 'settings']);
        Route::patch('settings/profile', [ClientController::class, 'updateProfile'])->middleware('throttle:10,1,updateProfile:');
        Route::patch('settings/business', [ClientController::class, 'updateBusiness']);
        Route::patch('settings/notifications', [ClientController::class, 'updateNotifications']);
        Route::post('settings/delete-request', [ClientController::class, 'requestDeletion'])->middleware('throttle:5,1,requestDeletion:');
    });
});
