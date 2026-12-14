// Los documentos legales viven en la landing (repo clipcard-landing). En local: VITE_SITE_URL=http://localhost:5199
const RAW_SITE_URL = (import.meta.env.VITE_SITE_URL ?? 'https://example.com').replace(/\/$/, '')

// En local, "localhost" se cambia por el host desde el que se abrió el panel (p. ej. 192.168.0.22 en el celular),
// porque en otro dispositivo "localhost" apunta a ese mismo dispositivo y la landing no carga.
export const SITE_URL = (() => {
  try {
    const u = new URL(RAW_SITE_URL)
    if (u.hostname === 'localhost' && typeof window !== 'undefined' && window.location.hostname !== 'localhost') u.hostname = window.location.hostname
    return u.toString().replace(/\/$/, '')
  } catch { return RAW_SITE_URL }
})()

export const legalLink = (path: '/terminos' | '/privacidad' | '/devoluciones' | '/propiedad-intelectual') => `${SITE_URL}${path}`
