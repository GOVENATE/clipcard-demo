import type { Destination } from '../../api/types'

// Cómo pide cada destino su dato y cómo se convierte en la URL a la que lleva la ClipCard.
export const DESTS: { key: Destination; icon: string; tone: string; label: string; placeholder: string; hint: string }[] = [
  { key: 'Mini página', icon: 'web', tone: 'bg-violet-50 text-violet-600', label: 'Tu mini página', placeholder: '', hint: 'Reseñas, menú, promociones, lealtad y redes en una sola página.' },
  { key: 'WiFi', icon: 'wifi', tone: 'bg-cyan-50 text-cyan-600', label: 'Nombre de tu red WiFi', placeholder: 'MiNegocio_WiFi', hint: 'Al tocar la tarjeta, el celular se conecta a esta red.' },
  { key: 'Google Reviews', icon: 'reviews', tone: 'bg-amber-50 text-amber-600', label: 'Enlace de tu negocio en Google Maps', placeholder: 'https://maps.app.goo.gl/...', hint: 'Cópialo desde Google Maps → Compartir.' },
  { key: 'Instagram', icon: 'photo_camera', tone: 'bg-pink-50 text-pink-600', label: 'Usuario de Instagram', placeholder: '@minegocio', hint: 'Sin espacios. También puedes pegar el enlace del perfil.' },
  { key: 'Facebook', icon: 'thumb_up', tone: 'bg-blue-50 text-blue-600', label: 'Página de Facebook', placeholder: 'facebook.com/minegocio', hint: 'Pega el enlace de tu página.' },
  { key: 'WhatsApp', icon: 'chat', tone: 'bg-green-50 text-green-600', label: 'Número de WhatsApp', placeholder: '33 1234 5678', hint: 'Número a 10 dígitos de México.' },
  { key: 'Sitio web', icon: 'language', tone: 'bg-sky-50 text-sky-600', label: 'Dirección de tu sitio web', placeholder: 'minegocio.com', hint: '' },
  { key: 'URL personalizada', icon: 'link', tone: 'bg-slate-100 text-slate-600', label: 'Enlace', placeholder: 'https://...', hint: 'Cualquier enlace: menú, catálogo, Linktree…' },
]

const withHttps = (v: string) => (/^https?:\/\//i.test(v) ? v : `https://${v}`)

export function buildUrl(dest: Destination, raw: string): string | null {
  const v = raw.trim()
  if (!v) return null
  let url: string
  if (dest === 'Instagram') url = /instagram\.com/i.test(v) ? withHttps(v) : `https://instagram.com/${v.replace(/^@/, '')}`
  else if (dest === 'Facebook') url = /facebook\.com|fb\.com/i.test(v) ? withHttps(v) : `https://facebook.com/${v.replace(/^@/, '')}`
  else if (dest === 'WhatsApp') {
    // 10 dígitos (MX), 52 + 10, o el formato viejo 521 + 10 (de "+52 1 …"); wa.me/ ya escrito también vale.
    const d = v.replace(/^https?:\/\/(wa\.me|api\.whatsapp\.com\/send\?phone=)\/?/i, '').replace(/\D/g, '')
    const mx = d.length === 10 ? d : d.length === 12 && d.startsWith('52') ? d.slice(2) : d.length === 13 && d.startsWith('521') ? d.slice(3) : null
    if (!mx) return null
    url = `https://wa.me/52${mx}`
  } else url = withHttps(v)
  try {
    const u = new URL(url)
    return u.hostname.includes('.') && !/\s/.test(url) ? u.toString() : null
  } catch {
    return null
  }
}
