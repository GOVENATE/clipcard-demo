// Categorías genéricas de negocio (asignar tarjeta y mini página).
export const CATEGORIES = ['Restaurante', 'Cafetería', 'Bar / Antro', 'Barbería / Salón', 'Clínica / Consultorio', 'Tienda / Comercio', 'Hotel / Hospedaje', 'Gimnasio / Deporte', 'Spa / Belleza', 'Servicios / Taller', 'Educación', 'Creador / Emprendedor', 'Otro']

// Palabras de la categoría de Google Maps ("Restaurante mexicano", "Peluquería", "Dentista"…) → nuestra categoría.
const FROM_GOOGLE: [RegExp, string][] = [
  [/caf[eé]|coffee|panader|pasteler|postre|helad|bakery/i, 'Cafetería'],
  [/bar\b|antro|cantina|discoteca|club nocturno|cervecer|pub\b|night/i, 'Bar / Antro'],
  [/restaurant|comida|taquer|pizz|marisc|cocina|asador|sushi|hamburgues|food|fonda|loncher|buffet/i, 'Restaurante'],
  [/barber|peluquer|sal[oó]n|estilis|hair/i, 'Barbería / Salón'],
  [/spa\b|belleza|u[ñn]as|est[eé]tica|masaje|cosm[eé]t|maquill|beauty|nail/i, 'Spa / Belleza'],
  [/cl[ií]nic|consultor|m[eé]dic|dentist|dental|doctor|hospital|farmac|psic|fisioter|veterin|[oó]ptic|laborator/i, 'Clínica / Consultorio'],
  [/hotel|hostal|motel|hospedaje|posada|alojamiento|lodging/i, 'Hotel / Hospedaje'],
  [/gimnas|gym|deport|crossfit|yoga|pilates|box|fitness/i, 'Gimnasio / Deporte'],
  [/escuela|colegio|universidad|academia|educaci|curso|guarder|kinder|school/i, 'Educación'],
  [/taller|mec[aá]nic|servicio|reparaci|lavander|cerrajer|plomer|electric|abogad|contador|inmobiliar|agencia/i, 'Servicios / Taller'],
  [/tienda|comercio|boutique|ropa|zapater|abarrot|super|mercado|ferreter|joyer|papeler|store|shop/i, 'Tienda / Comercio'],
]

/** Categoría a partir de la de Google Maps; si no se parece a ninguna, se usa tal cual (corta). */
export function categoryFromGoogle(google: string | null | undefined): string | null {
  const g = google?.trim()
  if (!g) return null
  return FROM_GOOGLE.find(([re]) => re.test(g))?.[1] ?? g.slice(0, 60)
}
