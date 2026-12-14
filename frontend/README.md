# Panel ClipCard

Panel web de ClipCard (React 19 + Vite + Tailwind 4): administración (lotes, preparar y grabar tarjetas NFC, asignar, pedidos, cuentas), portal del cliente y activación de tarjetas.

```bash
npm install
npm run dev          # http://localhost:5180 (la API se redirige a http://localhost:8010)
npm run lint
npm run build        # usa .env.production
```

- Variables: ver `.env.example` (desarrollo) y `.env.production` (producción).
- Para grabar tarjetas NFC desde el celular en local se necesita HTTPS: `DEV_HTTPS=1 npm run dev -- --host` con el certificado de `.certs/` (mkcert) o el túnel de `scripts/dev/`.
- Estructura: `src/api` (clientes HTTP), `src/auth`, `src/components/ui` (componentes base), `src/layouts`, `src/pages/{admin,app,activar,auth,checkout,public}`, `src/config`, `src/hooks`.
