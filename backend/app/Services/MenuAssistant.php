<?php

namespace App\Services;

use App\Models\Page;

// Asistente con IA que contesta preguntas sobre el menú.
// En esta demo está apagado (no llama a ninguna IA).
class MenuAssistant
{
    // Cuántos mensajes de la plática se mandan a la IA.
    const HISTORY = 6;

    // Días que se guarda una respuesta para preguntas repetidas.
    const CACHE_DAYS = 7;

    public static function enabled(Page $page): bool
    {
        return false;
    }

    public static function context(Page $page, array $promos = []): string
    {
        return '';
    }

    public static function ask(Page $page, array $messages, array $promos = []): string
    {
        return '';
    }

    public static function chain(): array
    {
        return [];
    }

    // Pregunta en minúsculas, sin acentos ni signos, para detectar preguntas repetidas.
    public static function normalize(string $question): string
    {
        $question = mb_strtolower(trim($question));
        $question = strtr($question, ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u']);
        $question = preg_replace('/[^\p{L}\p{N} ]+/u', '', $question);
        $question = preg_replace('/\s+/', ' ', $question);

        return trim($question);
    }
}
