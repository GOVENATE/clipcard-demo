/**
 * Deja lista la foto o el logo antes de subirlo: la achica (las fotos del celular pesan varios MB),
 * la centra en un cuadro sin recortarla y respeta la transparencia de los logos PNG.
 * Así cualquier imagen (vertical, horizontal, HEIC del iPhone en Safari) se ve completa en el círculo del mini sitio.
 */

async function decode(file: File): Promise<CanvasImageSource & { width: number; height: number }> {
  try { return await createImageBitmap(file) } catch { /* Safari viejo: vía <img> */ }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } catch {
    throw new Error('No pudimos leer esa imagen. Usa una foto JPG o PNG.')
  } finally { URL.revokeObjectURL(url) }
}

function hasTransparency(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const data = ctx.getImageData(0, 0, w, h).data
  for (let i = 3; i < data.length; i += 16) if (data[i] < 250) return true
  return false
}

/** `square`: centra en un cuadro (foto o logo). Sin él, conserva la forma (foto de fondo). */
export async function prepareImage(file: File, { square = true, size = 800 } = {}): Promise<File> {
  const img = await decode(file)
  const scale = Math.min(1, size / Math.max(img.width, img.height))
  const w = Math.round(img.width * scale), h = Math.round(img.height * scale)
  // Primero se dibuja a su tamaño para saber si es un logo con fondo transparente.
  const probe = document.createElement('canvas')
  probe.width = w; probe.height = h
  const pctx = probe.getContext('2d', { willReadFrequently: true })!
  pctx.drawImage(img, 0, 0, w, h)
  const alpha = hasTransparency(pctx, w, h)

  // Cuadro final: la imagen completa y centrada; lo que sobra queda transparente (logo) o blanco (foto).
  const side = Math.max(w, h)
  const out = document.createElement('canvas')
  out.width = square ? side : w; out.height = square ? side : h
  const ctx = out.getContext('2d')!
  if (!alpha) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, out.width, out.height) }
  ctx.drawImage(probe, (out.width - w) / 2, (out.height - h) / 2)

  const type = alpha ? 'image/png' : 'image/jpeg'
  const blob = await new Promise<Blob | null>(res => out.toBlob(res, type, 0.88))
  if (!blob) throw new Error('No pudimos preparar la imagen. Intenta con otra.')
  return new File([blob], `foto.${alpha ? 'png' : 'jpg'}`, { type })
}
