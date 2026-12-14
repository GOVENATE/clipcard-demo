<?php

// Enlaces que no se pueden guardar en una ClipCard ni en una mini página. Se compara el dominio y sus subdominios.
// Agrega aquí lo que quieras bloquear (sin "www.").
return [
    'blocked_domains' => [
        // Acortadores: esconden el destino real.
        'bit.ly', 'tinyurl.com', 'cutt.ly', 'is.gd', 'ow.ly', 'rebrand.ly', 'shorturl.at', 't.ly', 'rb.gy', 'tiny.cc', 'bl.ink', 'lnkd.in', 'adf.ly', 'shorte.st', 'ouo.io',
        // Contenido para adultos.
        'pornhub.com', 'xvideos.com', 'xnxx.com', 'xhamster.com', 'redtube.com', 'youporn.com', 'onlyfans.com', 'fansly.com', 'chaturbate.com', 'stripchat.com', 'cam4.com', 'livejasmin.com', 'brazzers.com',
        // Apuestas.
        'bet365.com', 'stake.com', 'codere.mx', 'caliente.mx', 'betway.com', '1xbet.com', 'betano.com', 'bwin.com', 'pokerstars.com', 'playdoit.mx', 'strendus.com.mx',
    ],
    // Palabras en el dominio que delatan contenido prohibido.
    'blocked_words' => ['porn', 'xxx', 'casino', 'apuesta', 'betting', 'escort', 'hentai'],
    // Google Safe Browsing v4 (malware y phishing). Sin clave se omite esta revisión.
    'safe_browsing_key' => env('GOOGLE_SAFE_BROWSING_KEY'),
];
