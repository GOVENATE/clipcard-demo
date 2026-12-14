import type { MonthlyReport } from '../../api/types'

// Reporte mensual del negocio: PDF para presentar (resumen, gráficas, botones más usados y opiniones)
// y Excel con todos los datos en hojas. Se arman en el navegador con lo que da /pages/{id}/report.

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const monthLabel = (month: string) => { const [y, m] = month.split('-').map(Number); return `${MONTHS[(m ?? 1) - 1]} ${y}` }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const fileName = (r: MonthlyReport, ext: string) => `Reporte ${r.page.name} ${r.month}`.replace(/[\\/:*?"<>|]+/g, '').trim() + `.${ext}`
const n = (v: number) => v.toLocaleString('es-MX')
/** "+12% vs. mes anterior" (o "Nuevo" si el mes pasado fue cero). */
const delta = (now: number, prev: number) => (!prev ? (now ? 'Sin datos del mes anterior' : '') : `${now >= prev ? '+' : ''}${Math.round(((now - prev) / prev) * 100)}% vs. mes anterior`)

/** Texto bajo "Reseñas nuevas": calificación y total de Google contra el mes anterior y contra lo que tenía al empezar. */
function googleHint(t: MonthlyReport['totals']): string {
  if (t.googleRating === null && t.googleCount === null) return ''
  const parts = [`Calificación ${t.googleRating ?? '—'} · ${n(t.googleCount ?? 0)} reseñas`]
  if (t.googleCount !== null && t.googleCountPrev !== null) parts.push(`${t.googleCount - t.googleCountPrev >= 0 ? '+' : ''}${n(t.googleCount - t.googleCountPrev)} vs. mes anterior`)
  if (t.googleCount !== null && t.googleBaseCount !== null) parts.push(`${t.googleCount - t.googleBaseCount >= 0 ? '+' : ''}${n(t.googleCount - t.googleBaseCount)} desde que empezaste`)
  return parts.join(' · ')
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

const longDate = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
const shortDate = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace('.', '')

/** Logo de ClipCard (público en el panel) como imagen para el PDF; null si no carga. */
async function loadLogo(): Promise<{ data: string; ratio: number } | null> {
  try {
    const img = new Image(); img.src = '/logo-horizontal.png'
    await img.decode()
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight
    c.getContext('2d')!.drawImage(img, 0, 0)
    return { data: c.toDataURL('image/png'), ratio: img.naturalWidth / img.naturalHeight }
  } catch { return null }
}

const BLUE: [number, number, number] = [47, 91, 255]
const VIOLET: [number, number, number] = [124, 58, 237]
const INK: [number, number, number] = [31, 36, 51]
const MUTED: [number, number, number] = [107, 112, 128]
const LINE: [number, number, number] = [229, 231, 235]
const SOFT: [number, number, number] = [245, 247, 255]

export async function downloadReportPdf(r: MonthlyReport) {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ unit: 'mm', format: 'letter', compress: true })
  const W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight(), M = 16
  pdf.setProperties({ title: `Reporte ${r.page.name} · ${monthLabel(r.month)}`, creator: 'ClipCard' })
  let y = 0
  const color = (c: [number, number, number]) => pdf.setTextColor(...c)
  // Pie en todas las hojas (se dibuja al final para saber el total de páginas).
  const footers = () => {
    const total = pdf.getNumberOfPages()
    for (let i = 1; i <= total; i++) {
      pdf.setPage(i)
      pdf.setDrawColor(...LINE); pdf.line(M, H - 13, W - M, H - 13)
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7.5); color(INK); pdf.text('ClipCard', M, H - 8.5)
      pdf.setFont('helvetica', 'normal'); color(MUTED)
      pdf.text(`· example.com · WhatsApp 446 105 5529 · Reporte confidencial para ${r.page.name}`.slice(0, 110), M + 14, H - 8.5)
      pdf.text(`Página ${i} de ${total}`, W - M, H - 8.5, { align: 'right' })
    }
  }
  const room = (h: number) => { if (y + h > H - 18) { pdf.addPage(); y = M + 2 } }
  // `need`: alto de lo que sigue, para no dejar el título solo al final de una hoja.
  const title = (t: string, sub?: string, need = 12) => {
    y += 3
    room(16 + need)
    pdf.setFillColor(...BLUE); pdf.roundedRect(M, y - 4.2, 1.6, 5.2, 0.8, 0.8, 'F')
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(13); color(INK); pdf.text(t, M + 4, y)
    if (sub) { pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.5); color(MUTED); pdf.text(sub, M + 4, y + 4.5) }
    y += sub ? 9 : 6
  }

  // Encabezado: logo de ClipCard, tipo de documento y datos del negocio.
  const logo = await loadLogo()
  if (logo) pdf.addImage(logo.data, 'PNG', M, 11, 9 * logo.ratio, 9)
  else { pdf.setFont('helvetica', 'bold'); pdf.setFontSize(16); color(BLUE); pdf.text('ClipCard', M, 18) }
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9); color(BLUE); pdf.text('REPORTE MENSUAL DE DESEMPEÑO', W - M, 14, { align: 'right' })
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); color(MUTED)
  pdf.text(`Generado el ${longDate(r.generated)}`, W - M, 19, { align: 'right' })
  pdf.setFillColor(...BLUE); pdf.rect(M, 25, W - 2 * M - 40, 0.8, 'F')
  pdf.setFillColor(...VIOLET); pdf.rect(W - M - 40, 25, 40, 0.8, 'F')

  // Tarjeta del negocio
  pdf.setFillColor(...SOFT); pdf.roundedRect(M, 31, W - 2 * M, 30, 4, 4, 'F')
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); color(MUTED); pdf.text('NEGOCIO', M + 6, 39)
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(18); color(INK); pdf.text(pdf.splitTextToSize(r.page.name, W - 2 * M - 70)[0] as string, M + 6, 47)
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.5); color(MUTED)
  pdf.text((pdf.splitTextToSize([r.page.category, r.page.address].filter(Boolean).join(' · ') || 'Mini web ClipCard', W - 2 * M - 70) as string[]).slice(0, 2), M + 6, 53)
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); color(MUTED); pdf.text('PERIODO', W - M - 6, 39, { align: 'right' })
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(13); color(INK); pdf.text(cap(monthLabel(r.month)), W - M - 6, 47, { align: 'right' })
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); color(MUTED); pdf.text(`${shortDate(r.from)} al ${shortDate(r.to)}`, W - M - 6, 53, { align: 'right' })
  y = 69

  // Resumen en una frase
  const tt = r.totals
  const summary = `Este mes tus ClipCards se usaron ${n(tt.scans)} ${tt.scans === 1 ? 'vez' : 'veces'} y tus clientes dieron ${n(tt.clicks)} ${tt.clicks === 1 ? 'clic' : 'clics'} en tu mini web.` +
    (tt.surveys ? ` Respondieron ${n(tt.surveys)} ${tt.surveys === 1 ? 'encuesta' : 'encuestas'}${tt.average !== null ? ` con un promedio de ${tt.average} estrellas` : ''}.` : '')
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9.5); color(INK)
  const sl = pdf.splitTextToSize(summary, W - 2 * M) as string[]
  pdf.text(sl, M, y); y += sl.length * 4.6 + 5

  // Indicadores
  const t = r.totals
  const kpis: [string, string, string][] = [
    ['Escaneos de tus tarjetas', n(t.scans), delta(t.scans, t.scansPrev) || `NFC ${n(t.nfc)} · QR ${n(t.qr)}`],
    ['Clics en tu mini web', n(t.clicks), delta(t.clicks, t.clicksPrev)],
    ['Encuestas respondidas', n(t.surveys), t.average !== null ? `Promedio ${t.average} de 5 estrellas` : 'Sin calificaciones'],
    ['Opiniones salvadas', n(t.saved), 'Quejas de 1 a 3 estrellas que no llegaron a Google'],
    ['Clientes enviados a Google', n(t.toGoogle), 'Fueron a dejar su reseña'],
    ['Reseñas nuevas en Google', n(t.googleNew), googleHint(t)],
  ]
  const kw = (W - 2 * M - 8) / 3, kh = 24
  kpis.forEach(([label, value, hint], i) => {
    const x = M + (i % 3) * (kw + 4), top = y + Math.floor(i / 3) * (kh + 4)
    pdf.setFillColor(...SOFT); pdf.setDrawColor(...LINE); pdf.roundedRect(x, top, kw, kh, 3, 3, 'FD')
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); color(MUTED); pdf.text(label, x + 4, top + 6)
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(18); color(INK); pdf.text(value, x + 4, top + 15)
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(6.8); color(MUTED); pdf.text(pdf.splitTextToSize(hint, kw - 8).slice(0, 2), x + 4, top + 19.5)
  })
  y += 2 * (kh + 4) + 6

  // Gráfica diaria: escaneos y clics
  title('Actividad por día', 'Barras azules: escaneos de tarjetas · barras moradas: clics dentro de tu mini web', 50)
  const ch = 42, cw = W - 2 * M, max = Math.max(1, ...r.daily.map(d => Math.max(d.scans, d.clicks)))
  pdf.setDrawColor(...LINE); pdf.line(M, y + ch, M + cw, y + ch)
  const slot = cw / r.daily.length, bw = Math.max(0.6, slot / 2 - 0.4)
  r.daily.forEach((d, i) => {
    const x = M + i * slot
    const hs = (d.scans / max) * ch, hc = (d.clicks / max) * ch
    if (hs) { pdf.setFillColor(...BLUE); pdf.rect(x + 0.3, y + ch - hs, bw, hs, 'F') }
    if (hc) { pdf.setFillColor(...VIOLET); pdf.rect(x + 0.3 + bw, y + ch - hc, bw, hc, 'F') }
    if (i % 5 === 0 || i === r.daily.length - 1) { pdf.setFontSize(6.5); color(MUTED); pdf.text(String(Number(d.date.slice(8))), x + slot / 2, y + ch + 4, { align: 'center' }) }
  })
  pdf.setFontSize(6.5); color(MUTED); pdf.text(`máx. ${n(max)}`, M + cw, y - 1, { align: 'right' })
  y += ch + 12

  // Botones más usados
  title('Lo que más tocan tus clientes', 'Clics en cada botón de tu mini web durante el mes')
  if (!r.targets.length) { pdf.setFontSize(9); color(MUTED); pdf.text('Aún no hay clics este mes.', M, y + 2); y += 8 }
  const tmax = Math.max(1, ...r.targets.map(x => x.count))
  r.targets.slice(0, 12).forEach(tg => {
    room(7)
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.5); color(INK); pdf.text(tg.label, M, y + 3.2)
    const bx = M + 62, bwid = W - 2 * M - 62 - 14
    pdf.setFillColor(...SOFT); pdf.roundedRect(bx, y, bwid, 4.2, 2, 2, 'F')
    pdf.setFillColor(...VIOLET); pdf.roundedRect(bx, y, Math.max(2, (tg.count / tmax) * bwid), 4.2, 2, 2, 'F')
    pdf.setFont('helvetica', 'bold'); pdf.text(n(tg.count), W - M, y + 3.2, { align: 'right' })
    y += 6.5
  })
  y += 4

  // Calificaciones de la encuesta
  title('Calificaciones de la encuesta', t.surveys ? `${n(t.surveys)} ${t.surveys === 1 ? 'respuesta' : 'respuestas'} · promedio ${t.average ?? '-'} de 5` : 'Sin respuestas este mes', 34)
  const smax = Math.max(1, ...Object.values(r.byStars))
  for (const s of [5, 4, 3, 2, 1]) {
    room(7)
    const c = r.byStars[s] ?? 0
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.5); color(INK); pdf.text(`${s} estrella${s > 1 ? 's' : ''}`, M, y + 3.2)
    const bx = M + 30, bwid = W - 2 * M - 30 - 14
    pdf.setFillColor(...SOFT); pdf.roundedRect(bx, y, bwid, 4.2, 2, 2, 'F')
    pdf.setFillColor(s >= 4 ? 245 : 239, s >= 4 ? 158 : 68, s >= 4 ? 11 : 68); pdf.roundedRect(bx, y, Math.max(c ? 2 : 0, (c / smax) * bwid), 4.2, 2, 2, 'F')
    pdf.setFont('helvetica', 'bold'); pdf.text(n(c), W - M, y + 3.2, { align: 'right' })
    y += 6.5
  }
  y += 4

  // Horas con más escaneos
  const hmax = Math.max(1, ...r.byHour), hh = 22, hs = (W - 2 * M) / 24
  title('Horas con más escaneos', 'Ayuda a saber cuándo hay más clientes usando tus tarjetas', hh + 8)
  r.byHour.forEach((v, h) => {
    const bh = (v / hmax) * hh
    if (bh) { pdf.setFillColor(...BLUE); pdf.rect(M + h * hs + 0.6, y + hh - bh, hs - 1.2, bh, 'F') }
    if (h % 3 === 0) { pdf.setFontSize(6.5); color(MUTED); pdf.text(`${h}h`, M + h * hs + hs / 2, y + hh + 4, { align: 'center' }) }
  })
  y += hh + 10

  // Comentarios y reseñas
  const comments = r.surveys.filter(s => s.comment)
  if (comments.length) {
    title('Lo que te dijeron en privado', 'Comentarios de la encuesta (no se publicaron en Google)', 14)
    for (const c of comments.slice(0, 40)) {
      const lines = pdf.splitTextToSize(`"${c.comment}"`, W - 2 * M - 4) as string[]
      room(lines.length * 4 + 9)
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8); color(INK)
      pdf.text(`${c.rating} estrella${c.rating > 1 ? 's' : ''} · ${c.date.slice(0, 10).split('-').reverse().join('/')}${c.contact ? ` · Contacto: ${c.contact}` : ''}`, M, y + 3)
      pdf.setFont('helvetica', 'normal'); color(MUTED); pdf.text(lines, M, y + 7.5)
      y += lines.length * 4 + 8
    }
  }
  if (r.googleReviews.length) {
    title('Reseñas nuevas en Google', `${n(r.googleReviews.length)} ${r.googleReviews.length === 1 ? 'reseña publicada' : 'reseñas publicadas'} este mes`, 14)
    for (const g of r.googleReviews.slice(0, 40)) {
      const lines = pdf.splitTextToSize(g.text ? `"${g.text}"` : '(sin texto)', W - 2 * M - 4).slice(0, 6) as string[]
      room(lines.length * 4 + 9)
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8); color(INK)
      pdf.text(`${g.author ?? 'Cliente'} · ${g.rating} estrella${g.rating > 1 ? 's' : ''}${g.date ? ` · ${g.date.split('-').reverse().join('/')}` : ''}`, M, y + 3)
      pdf.setFont('helvetica', 'normal'); color(MUTED); pdf.text(lines, M, y + 7.5)
      y += lines.length * 4 + 8
    }
  }
  footers()
  save(pdf.output('blob'), fileName(r, 'pdf'))
}

export async function downloadReportExcel(r: MonthlyReport) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const head = (labels: string[]) => labels.map(value => ({ value, fontWeight: 'bold' as const, backgroundColor: '#EEF2FF' }))
  const t = r.totals
  const summary = [
    [{ value: 'ClipCard · Reporte mensual de desempeño', fontWeight: 'bold' as const, fontSize: 16, color: '#2F5BFF' }],
    [{ value: r.page.name, fontWeight: 'bold' as const, fontSize: 13 }],
    [[r.page.category, r.page.address].filter(Boolean).join(' · ') || 'Mini web ClipCard'],
    [`Periodo: ${cap(monthLabel(r.month))} (${r.from} a ${r.to}) · Generado el ${longDate(r.generated)}`],
    ['example.com · WhatsApp 446 105 5529'],
    [],
    head(['Indicador', 'Este mes', 'Mes anterior']),
    ['Escaneos de tarjetas', t.scans, t.scansPrev],
    ['Escaneos por NFC', t.nfc, null],
    ['Escaneos por QR', t.qr, null],
    ['Clics en la mini web', t.clicks, t.clicksPrev],
    ['Encuestas respondidas', t.surveys, t.surveysPrev],
    ['Promedio de la encuesta (1 a 5)', t.average, null],
    ['Opiniones salvadas (1-3 estrellas en privado)', t.saved, null],
    ['Clientes enviados a Google', t.toGoogle, null],
    ['Reseñas nuevas en Google', t.googleNew, null],
    ['Calificación en Google', t.googleRating, t.googleRatingPrev],
    ['Total de reseñas en Google', t.googleCount, t.googleCountPrev],
    ['Calificación al empezar', t.googleBaseRating, null],
    ['Reseñas al empezar', t.googleBaseCount, null],
    [],
    head(['Botón de la mini web', 'Clics', '']),
    ...r.targets.map(x => [x.label, x.count, null]),
  ]
  const sheets = [
    { sheet: 'Resumen', data: summary, columns: [{ width: 44 }, { width: 14 }, { width: 14 }] },
    { sheet: 'Por día', data: [head(['Fecha', 'Escaneos', 'Clics']), ...r.daily.map(d => [d.date, d.scans, d.clicks])], columns: [{ width: 14 }, { width: 12 }, { width: 12 }] },
    { sheet: 'Escaneos', data: [head(['Fecha y hora', 'Tarjeta', 'Cómo']), ...r.scans.map(s => [s.date, s.card, s.src])], columns: [{ width: 20 }, { width: 14 }, { width: 8 }] },
    { sheet: 'Clics', data: [head(['Fecha y hora', 'Tarjeta', 'Botón']), ...r.clicks.map(c => [c.date, c.card, c.target])], columns: [{ width: 20 }, { width: 14 }, { width: 34 }] },
    { sheet: 'Opiniones', data: [head(['Fecha y hora', 'Tarjeta', 'Estrellas', 'Resultado', 'Comentario', 'Contacto']), ...r.surveys.map(s => [s.date, s.card, s.rating, s.result, s.comment, s.contact])], columns: [{ width: 20 }, { width: 12 }, { width: 10 }, { width: 18 }, { width: 60 }, { width: 24 }] },
    { sheet: 'Reseñas Google', data: [head(['Fecha', 'Autor', 'Estrellas', 'Reseña']), ...r.googleReviews.map(g => [g.date, g.author, g.rating, g.text])], columns: [{ width: 12 }, { width: 24 }, { width: 10 }, { width: 80 }] },
  ]
  const blob = await writeXlsxFile(sheets.map(s => ({ ...s, data: s.data.map(row => row.map(c => (c === undefined ? null : c))) })) as Parameters<typeof writeXlsxFile>[0], {}).toBlob()
  save(blob, fileName(r, 'xlsx'))
}
