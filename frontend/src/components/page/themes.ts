// Diseños del mini sitio. El tema se guarda como texto: un diseño ("sunset"), un color propio ("c:#ff0066") o "photo" (foto de fondo).
export type ThemeId = string

export type MiniTheme = {
  id: ThemeId
  label: string
  /** Fondo de la página (CSS background). */
  bg: string
  /** Luces de color suaves encima del fondo. */
  glow: [string, string, string]
  /** Texto sobre el fondo (nombre del negocio, títulos y pie): claro u oscuro. */
  ink: 'light' | 'dark'
  /** Tarjetas de los accesos: blancas u oscuras. */
  cards: 'light' | 'dark'
}

export const THEMES: MiniTheme[] = [
  { id: 'light', label: 'Crema', bg: 'linear-gradient(180deg,#fbf8f1 0%,#f5eee0 55%,#efe5d2 100%)', glow: ['#f6dca4', '#c9d9ff', '#f5c6d6'], ink: 'dark', cards: 'light' },
  { id: 'dark', label: 'Noche', bg: 'linear-gradient(180deg,#0f1424 0%,#0a0e1b 55%,#070a14 100%)', glow: ['#2f4bd6', '#8b3fd9', '#0e8fb8'], ink: 'light', cards: 'dark' },
  { id: 'sunset', label: 'Atardecer', bg: 'linear-gradient(160deg,#feda75 0%,#fa7e1e 25%,#d62976 55%,#962fbf 80%,#4f5bd5 100%)', glow: ['#ffd36e', '#ff4f9a', '#6a5cff'], ink: 'light', cards: 'light' },
  { id: 'ocean', label: 'Océano', bg: 'linear-gradient(160deg,#00c6ff 0%,#0072ff 60%,#1f3fbf 100%)', glow: ['#7ee8fa', '#3a7bd5', '#00d2ff'], ink: 'light', cards: 'light' },
  { id: 'peach', label: 'Durazno', bg: 'linear-gradient(160deg,#ffecd2 0%,#fcb69f 100%)', glow: ['#ffd6a5', '#ff9a8b', '#ffe3c2'], ink: 'dark', cards: 'light' },
  { id: 'lavender', label: 'Lavanda', bg: 'linear-gradient(160deg,#e0c3fc 0%,#c7d2fe 50%,#8ec5fc 100%)', glow: ['#d8b4fe', '#a5b4fc', '#93c5fd'], ink: 'dark', cards: 'light' },
  { id: 'rose', label: 'Rosa', bg: 'linear-gradient(160deg,#ff9a9e 0%,#fecfef 100%)', glow: ['#ffb3c1', '#ffd6e8', '#ff8fab'], ink: 'dark', cards: 'light' },
]

const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const toHex = (rgb: number[]) => '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const mix = (a: string, b: string, t: number) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i]! - v) * t)) }
const luminance = (h: string) => { const [r, g, b] = hex(h).map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! }

/** Diseño con el color que elige el negocio: degradado de su color a uno más profundo; el texto se ajusta solo para leerse bien. */
export function colorTheme(color: string): MiniTheme {
  const c = /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : '#2f5bff'
  const light = luminance(c) > 0.45
  return {
    id: `c:${c}`, label: 'Mi color',
    bg: `linear-gradient(160deg,${mix(c, '#ffffff', 0.25)} 0%,${c} 50%,${mix(c, '#000000', 0.35)} 100%)`,
    glow: [mix(c, '#ffffff', 0.5), mix(c, '#000000', 0.2), mix(c, '#ffffff', 0.3)],
    ink: light ? 'dark' : 'light', cards: 'light',
  }
}

export const PHOTO_THEME: MiniTheme = { id: 'photo', label: 'Mi foto', bg: '#111827', glow: ['#000', '#000', '#000'], ink: 'light', cards: 'light' }

export function themeOf(id: string | null | undefined): MiniTheme {
  if (id?.startsWith('c:')) return colorTheme(id.slice(2))
  if (id === 'photo') return PHOTO_THEME
  return THEMES.find(t => t.id === id) ?? THEMES[0]!
}
