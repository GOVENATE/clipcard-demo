# API ClipCard

API de ClipCard (Laravel 13 + Sanctum): autenticación, panel de administración, portal del cliente, redirección de tarjetas (`/r/<ID>`) y módulo de tienda para la landing (`/api/shop/*`).

```bash
composer setup       # dependencias, .env, clave, SQLite y migraciones
composer dev         # http://localhost:8010
php artisan test
```

- `routes/api.php`: auth, `/api/app/*` (cliente), `/api/admin/*` (administración).
- `routes/shop.php`: catálogo, pedidos, contacto y leads de la landing.
- `routes/web.php`: `GET /r/{publicId}`, el enlace grabado en cada tarjeta.
- El administrador inicial lo crea la migración `create_master_user`.
