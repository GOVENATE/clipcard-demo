import { buildUrl } from '../../pages/app/destinations'
import type { BusinessPage, PageInput, PageLink } from '../../api/types'

// Datos y reglas de la mini página que comparten el editor, el panel del cliente y el admin.
export type BusinessHit = { name: string; address: string; category?: string; url: string; placeId?: string; rating?: number | null; website?: string | null; phone?: string | null }
export type SocialFound = { instagram: string | null; facebook: string | null; tiktok: string | null; whatsapp: string | null; websiteIsSocial?: boolean }

const SOCIAL_HOST = /(^|\.)(instagram\.com|facebook\.com|fb\.com|tiktok\.com|wa\.me|whatsapp\.com)$/i

/** Lo que Google ya sabe del negocio, convertido en sus enlaces: teléfono → WhatsApp y su sitio web (si no es una red). */
export function linksFromGoogle(h: BusinessHit): Partial<Record<PageLink, string>> {
  const out: Partial<Record<PageLink, string>> = {}
  const digits = (h.phone ?? '').replace(/\D/g, '')
  if (digits.length === 10) out.whatsapp = `https://wa.me/52${digits}`
  else if (digits.length >= 11 && digits.length <= 15) out.whatsapp = `https://wa.me/${digits}`
  if (h.website) {
    try { if (!SOCIAL_HOST.test(new URL(h.website).hostname)) out.website = h.website } catch { /* enlace raro: se ignora */ }
  }
  return out
}

/** Mensaje después de calificar si el negocio no escribe otro (igual que en el backend). */
export const WELCOME_DEFAULT = 'Gracias por visitarnos'

export const emptyPage = (name = ''): PageInput => ({
  name, category: null, placeId: null, googleReviewUrl: null, photoUrl: null, backgroundUrl: null, theme: 'light',
  sections: { reviews: true, links: false, wifi: false, menu: false, promos: false, loyalty: false, roulette: false },
  links: { instagram: null, facebook: null, tiktok: null, whatsapp: null, website: null },
  wifi: { ssid: null, password: null, security: 'WPA' },
  menu: { url: null }, promos: [], loyalty: { goal: 8, reward: null, pin: null },
  roulette: { frequency: 'day', redeemAfter: 1, redeemDays: 3, title: null, prizes: [{ label: '10% de descuento', chance: 20 }, { label: 'Bebida gratis', chance: 10 }] },
  channel: { url: null, afterSpin: true, message: null },
  welcomeMessage: WELCOME_DEFAULT,
})

/** Convierte lo que escribe el usuario (usuario, número o enlace) en la URL final. */
export function linkUrl(key: PageLink, raw: string): string | null {
  const v = raw.trim()
  if (!v) return null
  if (key === 'tiktok') return /tiktok\.com/i.test(v) ? (/^https?:\/\//i.test(v) ? v : `https://${v}`) : `https://www.tiktok.com/@${v.replace(/^@/, '')}`
  return buildUrl(({ instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp', website: 'Sitio web' } as const)[key], v)
}

/** Cuántos destinos muestra la página. Se usa para decidir cómo se muestra la página. */
export const destinationCount = (v: PageInput) =>
  Number(v.sections.reviews) + Number(v.sections.wifi) + Number(v.sections.menu) + Number(v.sections.promos) + Number(v.sections.loyalty) + Number(v.sections.roulette ?? false) + (v.sections.links ? Object.values(v.links).filter(Boolean).length : 0)

/** Revisa que la página tenga lo necesario antes de guardar. Devuelve el error o null. */
export function pageError(v: PageInput): string | null {
  if (!v.name.trim()) return 'Escribe el nombre del negocio.'
  if (v.sections.links && Object.values(v.links).every(x => !x)) return 'Agrega al menos una red o apaga "Redes y contacto".'
  if (v.sections.menu && !v.menu.url) return 'Sube el menú o pega su enlace, o apaga esa sección.'
  if (v.sections.promos && !v.promos.some(p => p.title.trim())) return 'Agrega al menos una promoción o apaga esa sección.'
  if (v.sections.loyalty && !v.loyalty.reward?.trim()) return 'La lealtad necesita el premio.'
  if (v.sections.roulette) {
    const prizes = (v.roulette?.prizes ?? []).filter(p => p.label.trim())
    if (!prizes.some(p => p.chance > 0)) return 'La ruleta necesita al menos un premio con probabilidad.'
    if (prizes.reduce((a, p) => a + p.chance, 0) > 100) return 'Las probabilidades de la ruleta suman más de 100%.'
  }
  if (v.channel?.url && !/^https:\/\/(www\.)?(whatsapp\.com\/channel\/|chat\.whatsapp\.com\/)[A-Za-z0-9_-]+/.test(v.channel.url)) return 'El enlace del canal de WhatsApp no es válido.'
  if (v.googleReviewUrl) { try { new URL(v.googleReviewUrl) } catch { return 'El enlace de reseñas no es válido.' } }
  return null
}

/** Página guardada → lo que edita el formulario. */
export const toInput = (p: BusinessPage): PageInput => ({ name: p.name, category: p.category, placeId: p.placeId, googleReviewUrl: p.googleReviewUrl, photoUrl: p.photoUrl, coverUrl: p.coverUrl ?? null, googleCoverUrl: p.googleCoverUrl ?? null, googleLogoUrl: p.googleLogoUrl ?? null, backgroundUrl: p.backgroundUrl, theme: p.theme, sections: p.sections, links: p.links, wifi: p.wifi, menu: p.menu, promos: p.promos, loyalty: p.loyalty, roulette: p.roulette, channel: p.channel })
