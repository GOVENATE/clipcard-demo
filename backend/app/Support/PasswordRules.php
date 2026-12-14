<?php

namespace App\Support;

use Illuminate\Validation\Rules\Password;

// Contraseñas nuevas: mínimo 10 caracteres, con letras y números.
class PasswordRules
{
    public static function rule(): Password
    {
        return Password::min(10)->letters()->numbers();
    }

    public const MESSAGE = 'La contraseña debe tener al menos 10 caracteres, con letras y números.';
}
