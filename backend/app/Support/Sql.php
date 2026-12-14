<?php

namespace App\Support;

// Ayudas para consultas con texto del usuario. Los valores siempre van como parámetros, nunca concatenados.
class Sql
{
    // Carácter de escape de LIKE: "!" funciona igual en MySQL y SQLite (la diagonal invertida no).
    public const ESCAPE = '!';

    // Patrón LIKE "contiene" con los comodines del usuario escapados (% _ ! se buscan literalmente).
    public static function contains(string $q): string
    {
        return '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $q).'%';
    }
}
