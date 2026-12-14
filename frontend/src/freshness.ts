declare const __BUILD_ID__: string

/**
 * Evita que el celular muestre una versión vieja de la app (p. ej. la mini web con el diseño anterior).
 * Algunos navegadores (sobre todo Chrome en Android) guardan la página principal y la vuelven a abrir sin preguntar
 * al servidor. Al abrir y al volver a la pestaña se revisa /version.json (nunca desde caché); si hay una versión
 * nueva, se recarga una vez.
 */
const KEY = 'clipcard.reloaded-for'

async function check() {
  if (import.meta.env.DEV) return
  try {
    const r = await fetch(`/version.json?ts=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return
    const { build } = (await r.json()) as { build?: string }
    if (!build || build === __BUILD_ID__) return
    // Una sola recarga por versión, para no quedar en un ciclo si algo raro pasa.
    if (sessionStorage.getItem(KEY) === build) return
    sessionStorage.setItem(KEY, build)
    location.reload()
  } catch { /* sin red o sin almacenamiento: se sigue con lo que hay */ }
}

export function keepFresh() {
  void check()
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check() })
  // Al volver con "atrás" el navegador puede mostrar la página congelada en memoria: también se revisa.
  window.addEventListener('pageshow', e => { if (e.persisted) void check() })
  // Si una versión vieja pide un archivo que ya no existe, se recarga para traer la nueva.
  window.addEventListener('vite:preloadError', () => {
    try { if (sessionStorage.getItem(KEY) === 'preload') return; sessionStorage.setItem(KEY, 'preload') } catch { /* sin almacenamiento */ }
    location.reload()
  })
}
