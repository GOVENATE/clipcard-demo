import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { networkInterfaces } from 'node:os'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// DEV_HTTPS=1 sirve el sitio con HTTPS (certificado local en .certs/). Hace falta para probar
// Web NFC desde el celular, porque Chrome solo la activa en páginas seguras.
const https = process.env.DEV_HTTPS
  ? { key: readFileSync('.certs/dev-key.pem'), cert: readFileSync('.certs/dev-cert.pem') }
  : undefined

// IPv4 de la red Wi-Fi/Ethernet de esta computadora (la que usa el celular en la misma red).
function lanIp(): string | undefined {
  const nets = networkInterfaces()
  const preferred = ['en0', 'en1', ...Object.keys(nets)]
  for (const name of preferred)
    for (const n of nets[name] ?? [])
      if (n.family === 'IPv4' && !n.internal) return n.address
  return undefined
}

// Versión de cada build: la app la compara con /version.json para no quedarse con una copia vieja guardada en el celular.
// También dice qué versión (backend/VERSION) y qué commit se subieron, para revisar el deploy.
const BUILD_ID = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
const readVersion = () => { try { return readFileSync(new URL('../backend/VERSION', import.meta.url), 'utf8').trim() } catch { return process.env.APP_VERSION ?? 'dev' } }
const readCommit = () => {
  if (process.env.GIT_SHA) return process.env.GIT_SHA.slice(0, 7)
  try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() } catch { return 'desconocido' }
}
function versionFile(): Plugin {
  return { name: 'clip-version', apply: 'build', generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: readVersion(), commit: readCommit(), build: BUILD_ID, builtAt: new Date().toISOString() }) })
  } }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // VITE_PUBLIC_BASE=auto → el chip se graba con la IP actual (https://<IP>:5180/r/<ID>). Para el dominio real
  // pon VITE_PUBLIC_BASE=example.com/r/ (producción ya lo usa en .env.production).
  const define: Record<string, string> = { __BUILD_ID__: JSON.stringify(BUILD_ID) }
  if (env.VITE_PUBLIC_BASE === 'auto') {
    const ip = lanIp() ?? 'localhost'
    define['import.meta.env.VITE_PUBLIC_BASE'] = JSON.stringify(`${ip}:5180/r/`)
  }
  return {
    plugins: [react(), tailwindcss(), versionFile()],
    define,
    // En desarrollo, /api va al backend de Laravel (php artisan serve --port=8010).
    server: { https, allowedHosts: ['.trycloudflare.com'], proxy: { '/api': 'http://localhost:8010' } },
  }
})
