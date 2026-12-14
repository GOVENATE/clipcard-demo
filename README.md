# ClipCard · Demo de portafolio

ClipCard es una plataforma de tarjetas NFC y QR para negocios. El cliente acerca su
celular a la tarjeta y le abre la página del negocio: el menú, las promociones, la
tarjeta de sellos o el link para dejar una reseña en Google.

Trabajé en este proyecto y esta es una versión recortada para enseñarlo. Trae un
negocio de ejemplo, el Café Aurora, con datos inventados.

## Cómo correrlo

Necesitas PHP 8.3 o más nuevo, Composer y Node 20.19 o más nuevo.

```bash
./iniciar.sh
```

El script instala todo, prepara la base de datos y abre el navegador en
http://localhost:5180. Ahí le das a **Entrar como negocio**.

La primera vez se tarda un poco por la instalación. Si el puerto 5180 está ocupado,
Vite usa el siguiente libre: revisa en la terminal qué dirección te dio.

## Qué puedes ver

- **El panel del negocio:** escaneos por día, opiniones de los clientes, el menú,
  el programa de lealtad y la mini página.
- **Lo que ve el cliente al escanear:** el menú digital, la ruleta de premios, su
  tarjeta de sellos y las promociones.

Puedes mover lo que quieras: cada vez que corres `./iniciar.sh` los datos vuelven a
como estaban. También puedes reiniciarlos con `cd backend && php artisan demo:reset`.

## Con qué está hecho

- Backend: Laravel 13 (PHP) con SQLite
- Frontend: React 19 con TypeScript, Vite y Tailwind

Las pruebas del backend se corren así:

```bash
cd backend && php artisan test
```

## Qué no trae

Esta versión no tiene pagos, ventas, el panel de administración ni el de vendedores.
Tampoco se conecta a servicios de afuera (Google, WhatsApp, Stripe, Instagram): esas
partes están vacías para que lo demás funcione sin internet. No hay datos reales.

El código se comparte para que lo puedan revisar.
