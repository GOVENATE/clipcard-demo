<?php

use App\Http\Controllers\PublicController;
use Illuminate\Support\Facades\Route;

// URL grabada en las tarjetas y QR: registra el escaneo y redirige al destino.
Route::get('/r/{publicId}', [PublicController::class, 'redirect'])->middleware('throttle:120,1');
Route::get('/', fn () => response()->json(['app' => 'ClipCard API']));
