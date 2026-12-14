import QRCode from 'qrcode'
import { QR_MARK, QR_MARK_RATIO } from './qrMark'

// QR con corrección de errores alta (H): los módulos son redondeados, los ojos son cuadrados y van en azul
// y el centro lleva la tarjeta del logo de ClipCard. El contraste oscuro/claro se mantiene para que escanee en cualquier celular.
const INK = '#0F172A'
const BLUE = '#2F5BFF'
const QUIET_STD = 3

/** Estilo del QR: `mono` = solo negro sobre blanco con módulos cuadrados (para grabar con láser); `center` = palabra al centro en lugar del logo; '-' = QR liso, sin nada al centro. */
export type QrStyle = { mono?: boolean; center?: string | null }

export function qrSvg(value: string, style: QrStyle = {}) {
  const qr = QRCode.create(value, { errorCorrectionLevel: 'H' })
  const n = qr.modules.size
  const data = qr.modules.data
  const QUIET = style.mono ? 1 : QUIET_STD // grabado en placa: el borde blanco de la pieza ya hace de margen, así el QR sale más grande
  const total = n + QUIET * 2
  const plain = style.center?.trim() === '-'
  const word = plain ? '' : style.center?.trim().toUpperCase() || ''
  const mono = !!style.mono
  const ink = mono ? '#000000' : INK
  const eyeInk = mono ? '#000000' : BLUE

  // Hueco del centro (en módulos): el logo, o una caja para la palabra. Con corrección H cabe hasta ~30 % tapado; aquí se usa menos del 8 %.
  let box: { x0: number; y0: number; x1: number; y1: number }
  let fs = 0
  if (plain) {
    box = { x0: 0, y0: 0, x1: 0, y1: 0 }
  } else if (word) {
    const hh = Math.max(3, Math.round(n * 0.17))
    fs = hh * 0.66
    const textW = word.length * fs * 0.74
    const ww = Math.min(Math.round(n * 0.46), Math.ceil(textW + 2))
    if (textW + 2 > ww) fs = ((ww - 2) / word.length) / 0.74
    box = { x0: Math.floor((n - ww) / 2) - 1, y0: Math.floor((n - hh) / 2) - 1, x1: Math.floor((n - ww) / 2) + ww + 1, y1: Math.floor((n - hh) / 2) + hh + 1 }
  } else {
    const logo = Math.round(n * 0.27) | 1 // módulos del logo central (impar)
    const lo = Math.floor((n - logo) / 2)
    box = { x0: lo - 1, y0: lo - 1, x1: lo + logo + 1, y1: lo + logo + 1 }
  }
  const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8)
  const inLogo = (x: number, y: number) => x >= box.x0 && x < box.x1 && y >= box.y0 && y < box.y1

  let dots = ''
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (data[y * n + x] && !inFinder(x, y) && !inLogo(x, y)) dots += `<rect x="${x + QUIET}" y="${y + QUIET}" width="1" height="1" rx="${mono ? 0 : 0.32}"/>`

  const eye = (x: number, y: number) =>
    `<rect x="${x + QUIET + 0.5}" y="${y + QUIET + 0.5}" width="6" height="6" rx="${mono ? 0 : 0.25}" fill="none" stroke="${eyeInk}" stroke-width="1"/>` +
    `<rect x="${x + QUIET + 2}" y="${y + QUIET + 2}" width="3" height="3" rx="${mono ? 0 : 0.2}" fill="${eyeInk}"/>`

  let center = ''
  if (plain) {
    // sin logo ni palabra
  } else if (word) {
    const cx = QUIET + (box.x0 + box.x1) / 2, cy = QUIET + (box.y0 + box.y1) / 2
    center = `<rect x="${QUIET + box.x0}" y="${QUIET + box.y0}" width="${box.x1 - box.x0}" height="${box.y1 - box.y0}" fill="#fff"/>` +
      `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="Arial Black, Arial, Helvetica, sans-serif" font-weight="900" font-size="${fs}" fill="#000">${word.replace(/[&<>"]/g, '')}</text>`
  } else {
    const c = QUIET + n / 2
    const logo = box.x1 - box.x0 - 2
    const w = (logo + 0.6) * 0.98
    const h = w * QR_MARK_RATIO
    center = `<image href="${QR_MARK}" x="${c - w / 2}" y="${c - h / 2}" width="${w}" height="${h}"/>`
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${total} ${total}" shape-rendering="${mono ? 'crispEdges' : 'geometricPrecision'}">` +
    `<rect width="${total}" height="${total}" fill="#fff"/><g fill="${ink}">${dots}</g>` +
    eye(0, 0) + eye(n - 7, 0) + eye(0, n - 7) + center + `</svg>`
}


function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** El QR como PNG cuadrado de `size` px (1200 por defecto: nítido para imprenta). */
export async function qrPngBlob(value: string, size = 1200, style: QrStyle = {}): Promise<Blob> {
  const img = new Image()
  const url = URL.createObjectURL(new Blob([qrSvg(value, style)], { type: 'image/svg+xml' }))
  try {
    await new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = url })
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size })
    canvas.getContext('2d')!.drawImage(img, 0, 0, size, size)
    return await new Promise<Blob>((ok, fail) => canvas.toBlob(b => (b ? ok(b) : fail(new Error('No se pudo generar el PNG.'))), 'image/png'))
  } finally { URL.revokeObjectURL(url) }
}

export async function downloadQr(value: string, name: string, format: 'svg' | 'png', style: QrStyle = {}) {
  if (format === 'svg') return save(new Blob([qrSvg(value, style)], { type: 'image/svg+xml' }), `${name}.svg`)
  save(await qrPngBlob(value, 1200, style), `${name}.png`)
}

/** Descarga un archivo ya armado (para el ZIP de QR). */
export const saveBlob = save
