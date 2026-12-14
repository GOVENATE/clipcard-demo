<?php

namespace App\Http\Controllers;

use App\Models\Card;
use App\Models\Page;
use App\Models\User;
use App\Support\Demo;
use Illuminate\Http\Request;

// Cosas de la demo: la barra "DEMO" y entrar con un clic. Si la demo está apagada, todo da 404.
class DemoController extends Controller
{
    public function info()
    {
        if (! Demo::enabled()) {
            abort(404);
        }

        $roles = [];
        foreach (Demo::ROLES as $key => $role) {
            $roles[] = ['role' => $key, 'label' => $role['label'], 'hint' => $role['hint']];
        }

        return [
            'enabled' => true,
            'minutes' => Demo::minutes(),
            'resetsAt' => Demo::nextReset()->toIso8601String(),
            'whatsapp' => config('clipcard.demo.whatsapp'),
            'roles' => $roles,
            'miniweb' => self::miniweb(),
        ];
    }

    // La mini web del negocio de ejemplo, como la ve un cliente al tocar la tarjeta.
    private static function miniweb(): ?array
    {
        $card = Card::where('status', 'Activa')->whereNotNull('page_id')->orderBy('id')->first();
        if (! $card) {
            return null;
        }

        $page = Page::find($card->page_id);
        if (! $page) {
            return null;
        }

        return [
            'name' => $page->name,
            'category' => $page->category,
            'logo' => $page->google_logo_url ?: $page->photo_url,
            'cover' => $page->cover_url,
            'rating' => $page->google_rating ? (float) $page->google_rating : null,
            'url' => '/r/'.$card->public_id.'?src=qr&t=0',
        ];
    }

    public function login(Request $request)
    {
        if (! Demo::enabled()) {
            abort(404);
        }

        $data = $request->validate(['role' => 'required|in:'.implode(',', array_keys(Demo::ROLES))]);
        $email = Demo::ROLES[$data['role']]['email'];
        $user = User::where('email', $email)->where('status', 'Activo')->first();

        // Mientras se reinicia la demo, el usuario puede no existir por unos segundos.
        if (! $user) {
            return response()->json(['message' => 'La demo se está reiniciando. Intenta en unos segundos.'], 503);
        }

        return AuthController::session($user, $request);
    }
}
