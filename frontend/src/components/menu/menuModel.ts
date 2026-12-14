import type { MenuCategory, MenuData, MenuItem, MenuTag } from '../../api/types'

/** Etiquetas predefinidas (deben coincidir con MenuItem::TAGS del backend). */
export const TAGS: Record<string, { label: string; icon: string }> = {
  recomendado: { label: 'Recomendado', icon: 'thumb_up' },
  mas_pedido: { label: 'Más pedido', icon: 'trending_up' },
  nuevo: { label: 'Nuevo', icon: 'new_releases' },
  especialidad: { label: 'Especialidad de la casa', icon: 'workspace_premium' },
  de_temporada: { label: 'De temporada', icon: 'calendar_month' },
  casero: { label: 'Hecho en casa', icon: 'home' },
  vegano: { label: 'Vegano', icon: 'eco' },
  vegetariano: { label: 'Vegetariano', icon: 'spa' },
  sin_gluten: { label: 'Sin gluten', icon: 'grain' },
  sin_lactosa: { label: 'Sin lactosa', icon: 'water_drop' },
  sin_azucar: { label: 'Sin azúcar', icon: 'block' },
  saludable: { label: 'Saludable', icon: 'favorite' },
  picante: { label: 'Picante', icon: 'local_fire_department' },
  para_compartir: { label: 'Para compartir', icon: 'group' },
  para_ninos: { label: 'Para niños', icon: 'child_care' },
  con_alcohol: { label: 'Con alcohol', icon: 'local_bar' },
}

/** Las predefinidas agrupadas para que sea fácil encontrarlas en el editor. */
export const TAG_GROUPS: { label: string; tags: string[] }[] = [
  { label: 'Destacar', tags: ['recomendado', 'mas_pedido', 'nuevo', 'especialidad', 'de_temporada', 'casero'] },
  { label: 'Alimentación', tags: ['vegano', 'vegetariano', 'sin_gluten', 'sin_lactosa', 'sin_azucar', 'saludable'] },
  { label: 'Otros', tags: ['picante', 'para_compartir', 'para_ninos', 'con_alcohol'] },
]
export const MAX_TAGS = 8

/** Texto e ícono de cualquier etiqueta: las propias del negocio llevan un ícono de etiqueta. */
export const tagInfo = (t: string) => TAGS[t] ?? { label: t, icon: 'sell' }
export const isCustomTag = (t: string) => !TAGS[t]
/** Mismas reglas que el servidor para una etiqueta propia. */
export const validCustomTag = (t: string) => /^[\p{L}\p{N}][\p{L}\p{N}_ .,'&+\-()¡!¿?%#°]{0,29}$/u.test(t)

/** Íconos de categoría (Material Symbols). Se guardan por nombre en la columna `emoji`. */
export const CATEGORY_ICONS = ['restaurant', 'local_cafe', 'coffee', 'local_drink', 'local_bar', 'liquor', 'sports_bar', 'wine_bar', 'bakery_dining', 'breakfast_dining', 'egg_alt', 'lunch_dining', 'dinner_dining', 'ramen_dining', 'rice_bowl', 'soup_kitchen', 'set_meal', 'kebab_dining', 'local_pizza', 'tapas', 'icecream', 'cake', 'cookie', 'star']

// Menús guardados antes con emojis.
const LEGACY: Record<string, string> = { '☕': 'local_cafe', '🥤': 'local_drink', '🧋': 'local_drink', '🍹': 'local_bar', '🍺': 'sports_bar', '🍷': 'wine_bar', '🥗': 'tapas', '🍔': 'lunch_dining', '🌮': 'lunch_dining', '🍕': 'local_pizza', '🍝': 'dinner_dining', '🍣': 'set_meal', '🥩': 'kebab_dining', '🍗': 'kebab_dining', '🍟': 'tapas', '🥪': 'lunch_dining', '🍳': 'egg_alt', '🥞': 'breakfast_dining', '🍰': 'cake', '🍮': 'cake', '🍦': 'icecream', '🧁': 'cake', '🍩': 'bakery_dining', '🥐': 'bakery_dining', '⭐': 'star', '🔥': 'local_fire_department', '🍽️': 'restaurant' }
export const iconOf = (v: string | null | undefined) => (v && /^[a-z_]{2,16}$/.test(v) ? v : (v && LEGACY[v]) || 'restaurant')

let seq = 0
export const newKey = () => `n${Date.now().toString(36)}${(seq++).toString(36)}`
export const keyOf = (x: { id?: number; key?: string }) => (x.id ? `i${x.id}` : x.key!)

export const emptyItem = (): MenuItem => ({ key: newKey(), name: '', description: null, price: null, priceNote: null, image: null, tags: [], available: true, featured: false })
export const emptyCategory = (name = '', emoji: string | null = null): MenuCategory => ({ key: newKey(), name, emoji, visible: true, items: [] })

export const money = (n: number | null) => (n === null || n === undefined ? '' : new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n))

const it = (name: string, price: number, description: string | null = null, tags: MenuTag[] = []): MenuItem => ({ ...emptyItem(), name, price, description, tags })

/** Plantillas para empezar en segundos: el negocio solo cambia nombres y precios. */
export const TEMPLATES: { id: string; label: string; icon: string; menu: MenuData }[] = [
  { id: 'cafe', label: 'Cafetería', icon: 'local_cafe', menu: { categories: [
    { ...emptyCategory('Café', 'local_cafe'), items: [it('Americano', 40, 'Café de especialidad recién molido.'), it('Capuchino', 55, 'Espresso con leche cremosa y espuma.', ['recomendado']), it('Latte', 55)] },
    { ...emptyCategory('Bebidas frías', 'local_drink'), items: [it('Frappé de caramelo', 70), it('Té helado', 45)] },
    { ...emptyCategory('Panadería', 'bakery_dining'), items: [it('Croissant', 35), it('Concha', 25)] },
    { ...emptyCategory('Postres', 'cake'), items: [it('Pay de queso', 60, null, ['nuevo'])] },
  ] } },
  { id: 'restaurante', label: 'Restaurante', icon: 'restaurant', menu: { categories: [
    { ...emptyCategory('Entradas', 'tapas'), items: [it('Ensalada de la casa', 95), it('Sopa del día', 75)] },
    { ...emptyCategory('Platos fuertes', 'restaurant'), items: [it('Arrachera', 220, 'Con guarnición de frijoles y guacamole.', ['recomendado']), it('Pechuga a la plancha', 160)] },
    { ...emptyCategory('Bebidas', 'local_bar'), items: [it('Agua fresca', 35), it('Refresco', 35)] },
    { ...emptyCategory('Postres', 'cake'), items: [it('Flan napolitano', 55)] },
  ] } },
  { id: 'tacos', label: 'Taquería', icon: 'lunch_dining', menu: { categories: [
    { ...emptyCategory('Tacos', 'lunch_dining'), items: [it('Pastor', 22, null, ['recomendado']), it('Suadero', 22), it('Campechano', 25)] },
    { ...emptyCategory('Especialidades', 'local_fire_department'), items: [it('Gringa', 65), it('Volcán', 35, null, ['picante'])] },
    { ...emptyCategory('Bebidas', 'local_bar'), items: [it('Horchata', 30), it('Jamaica', 30)] },
  ] } },
  { id: 'bar', label: 'Bar', icon: 'local_bar', menu: { categories: [
    { ...emptyCategory('Cócteles', 'local_bar'), items: [it('Margarita', 120, null, ['recomendado']), it('Mojito', 120)] },
    { ...emptyCategory('Cervezas', 'sports_bar'), items: [it('Nacional', 45), it('Artesanal', 85, null, ['nuevo'])] },
    { ...emptyCategory('Botanas', 'tapas'), items: [it('Papas a la francesa', 75), it('Alitas', 140, null, ['picante'])] },
  ] } },
]

/** Lo que conviene mejorar para que el menú venda más. */
export function suggestions(m: MenuData): string[] {
  const items = m.categories.flatMap(c => c.items)
  const out: string[] = []
  const noPhoto = items.filter(i => !i.image).length
  const noDesc = items.filter(i => !i.description).length
  const noPrice = items.filter(i => i.price === null).length
  const empty = m.categories.filter(c => !c.items.length).length
  if (noPhoto) out.push(`${noPhoto} ${noPhoto === 1 ? 'platillo no tiene' : 'platillos no tienen'} foto. Los platillos con foto se piden mucho más.`)
  if (noDesc) out.push(`Agrega una descripción antojable a ${noDesc} ${noDesc === 1 ? 'platillo' : 'platillos'}.`)
  if (noPrice) out.push(`${noPrice} sin precio: tus clientes prefieren saber cuánto cuesta.`)
  if (empty) out.push(`${empty} ${empty === 1 ? 'categoría está vacía' : 'categorías están vacías'}; no se muestran a tus clientes.`)
  if (items.length && !items.some(i => i.featured)) out.push('Marca 2 o 3 platillos como destacados: aparecen hasta arriba del menú.')
  return out
}
