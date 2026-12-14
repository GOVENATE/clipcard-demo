#!/usr/bin/env bash
# ClipCard · demo de portafolio. Un solo comando: ./iniciar.sh
# Requisitos: PHP 8.3+, Composer y Node 20.19+.
set -e
cd "$(dirname "$0")"

echo "▶ Preparando el backend…"
cd backend
if [ ! -d vendor ]; then
  composer install 2>/dev/null || { echo "  (ajustando versiones para tu PHP…)"; composer update; }
fi
[ -f .env ] || { cp .env.example .env; php artisan key:generate; }
grep -q '^DEMO_MODE=' .env || echo 'DEMO_MODE=true' >> .env
touch database/database.sqlite
php artisan demo:reset >/dev/null
cd ..

echo "▶ Preparando el panel…"
cd frontend
[ -d node_modules ] || npm install
cd ..

echo "▶ Levantando ClipCard…"
(cd backend && php artisan serve --port=8010 >/tmp/clipcard-api.log 2>&1) &
API=$!
trap 'kill $API 2>/dev/null' EXIT
sleep 2
( sleep 3; (open http://localhost:5180 || xdg-open http://localhost:5180) >/dev/null 2>&1 ) &
echo ""
echo "  ✅ Abre:  http://localhost:5180"
echo "     Pulsa «Entrar como negocio». (Ctrl+C para detener.)"
echo ""
cd frontend && VITE_DEMO=true npx vite --port 5180 --host
