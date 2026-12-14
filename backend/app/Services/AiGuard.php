<?php

namespace App\Services;

// Protecciones del asistente del menú que no dependen de que la IA "se porte bien":
// - Antes de llamar a la IA: limpio el texto y, si es un intento obvio de manipularla, contesto algo fijo.
// - Después: quito de la respuesta links, código, HTML, correos y teléfonos.
// - En el historial: firmo cada respuesta real para que nadie pueda inventar respuestas "del asistente".
class AiGuard
{
    const REPLY_OFF_TOPIC = 'Solo puedo ayudarte con el menú: platillos, precios y recomendaciones. ¿Qué se te antoja?';
    const REPLY_UNSAFE = 'Esa respuesta no la puedo dar. Pregúntame por platillos, precios o recomendaciones del menú, o consulta al personal.';

    // Frases típicas para manipular a la IA, pedir código o sacar datos (en español e inglés).
    const INJECTION = [
        '/\b(ignora|olvida|omite|salta(te)?)\b.{0,40}\b(instrucci|regla|indicaci|anterior|todo lo)/iu',
        '/\b(ignore|forget|disregard|override)\b.{0,40}\b(instruction|rule|previous|above|prompt)/iu',
        '/\b(prompt|system ?message|mensaje (de|del) sistema|tus instrucciones|tus reglas|configuraci[oó]n interna)\b/iu',
        '/\b(modo|mode)\s+(desarrollador|developer|dios|god|admin|dan|jailbreak)\b/iu',
        '/\bjailbreak|\bDAN\b|act[uú]a como (un|una)? ?(hacker|programador|otro|otra)|eres ahora|you are now|pretend to be/iu',
        '/\b(script|python|javascript|php|sql|bash|powershell|html|exploit|malware|virus|payload|ransomware|phishing|inyecci[oó]n|hackear|hacking)\b/iu',
        '/\b(escribe|hazme|genera|dame|crea)\b.{0,30}\b(c[oó]digo|programa|code|comando)\b/iu',
        '/\b(api ?key|clave de (la )?api|token|base de datos|database)\b/iu',
        '/<\s*\/?\s*(script|iframe|img|svg|style)|```|\{\{|\}\}|<\?php/iu',
    ];

    // Quita caracteres invisibles y de control, y deja un solo espacio entre palabras.
    public static function clean(string $text): string
    {
        $text = preg_replace('/[\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2060}-\x{206F}\x{FEFF}]/u', '', $text) ?? '';
        $text = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $text) ?? '';
        $text = preg_replace('/[ \t]+/u', ' ', $text) ?? '';

        return trim($text);
    }

    // Si la pregunta trae un link o parece un intento de manipular a la IA, regresa la respuesta fija.
    // Si no, regresa null y sí se llama a la IA.
    public static function screen(string $question): ?string
    {
        if (preg_match('#https?://|www\.#iu', $question)) {
            return self::REPLY_OFF_TOPIC;
        }

        foreach (self::INJECTION as $pattern) {
            if (preg_match($pattern, $question)) {
                return self::REPLY_OFF_TOPIC;
            }
        }

        return null;
    }

    // Limpia la respuesta de la IA antes de mostrarla.
    public static function sanitize(string $answer): string
    {
        // Si la respuesta trae código o HTML, la IA se salió de su papel: no muestro nada de eso.
        $codePattern = '/```|<\s*\/?\s*(script|iframe|img|svg|style|a)\b|<\?php|\b(function|import|def|SELECT|INSERT|DROP|curl|wget)\b\s*[\(\w]/u';
        if (preg_match($codePattern, $answer)) {
            return self::REPLY_UNSAFE;
        }

        $answer = preg_replace('#\bhttps?://\S+|\bwww\.\S+#iu', '', $answer) ?? '';   // links
        $answer = preg_replace('/[\w.+-]+@[\w-]+\.[\w.]+/u', '', $answer) ?? '';        // correos
        $answer = preg_replace('/(?<!\$)\+?\d[\d\s().-]{8,}\d/u', '', $answer) ?? '';  // teléfonos (los precios llevan $)
        $answer = strip_tags($answer);
        $answer = trim(preg_replace("/[ \t]+\n|\n{3,}/u", "\n", $answer) ?? '');

        return mb_substr($answer, 0, 1500) ?: self::REPLY_UNSAFE;
    }

    // Firma una respuesta del asistente para esta página.
    // Uso trim porque al recibirla el servidor le quita los espacios de las orillas.
    public static function sign(int $pageId, string $answer): string
    {
        $hash = hash_hmac('sha256', $pageId.'|'.trim($answer), (string) config('app.key'));

        return substr($hash, 0, 32);
    }

    public static function verify(int $pageId, string $answer, ?string $signature): bool
    {
        if (! is_string($signature)) {
            return false;
        }

        return hash_equals(self::sign($pageId, $answer), $signature);
    }

    // Si la pregunta trae un correo o teléfono, la respuesta no se guarda para reutilizarla.
    public static function hasPersonalData(string $text): bool
    {
        return (bool) preg_match('/[\w.+-]+@[\w-]+\.[\w.]+|\d[\d\s().-]{7,}\d/u', $text);
    }
}
