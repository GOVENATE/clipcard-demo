/** Saca el ID de lo que dice el QR impreso (…/r/ABC123?src=qr) o de lo que se escribe (ABC123 o TC-0042). */
export function cardIdFrom(text: string): string | null {
  const t = text.trim()
  const fromUrl = t.match(/\/r\/([A-Za-z0-9]{4,12})(?:[/?#]|$)/)
  if (fromUrl) return fromUrl[1].toUpperCase()
  const tc = t.match(/^TC-?\s*(\d{1,6})$/i)
  if (tc) return `TC-${tc[1].padStart(4, '0')}`
  return /^[A-Za-z0-9]{4,12}$/.test(t) ? t.toUpperCase() : null
}
