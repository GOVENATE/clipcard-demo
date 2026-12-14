export type CardStatus = 'Pendiente de programación' | 'Disponible' | 'Asignada' | 'Activa' | 'Desactivada'
export type ProductKind = 'Card' | 'Cartel' | 'Etiqueta' | 'Placa' | 'Ruleta'
export type Destination = 'Google Reviews' | 'Instagram' | 'Facebook' | 'WhatsApp' | 'Sitio web' | 'URL personalizada' | 'Mini página' | 'WiFi'

export type PlanName = 'Máster' | 'Plus'

export type ClipCard = {
  /** Placa WiFi: la red tal cual va grabada en su QR (sin internet). null = aún sin red. */
  plateQr?: string | null
  blockedReason?: string | null
  id: string
  publicId: string
  activationCode: string
  product: ProductKind
  /** Lo que compró el cliente; vacío = tarjeta sin configurar de antemano. */
  plan: PlanName | null
  lockedDestination: Destination | null
  chip: string
  uid: string | null
  /** El WiFi o el destino cambiaron después de grabar el chip: hay que regrabarlo. */
  chipStale?: boolean
  chipWrittenAt?: string | null
  /** Hay una copia de antes del último borrado que se puede restaurar. */
  canRestore?: boolean
  /** false = pieza solo con QR (etiqueta sin chip): no hay nada que grabar. */
  nfc?: boolean
  lot: string
  status: CardStatus
  accountId: number | null
  orderId: string | null
  name: string | null
  business: string | null
  category: string | null
  pageId: number | null
  destination: Destination | null
  destinationUrl: string | null
  interactions: { today: number; month: number; total: number }
}

export type Lot = { id: string; name: string; product: ProductKind; chip: string; created: string; notes: string; from: number; to: number; templateId: number | null }

// Plantilla de impresión: imagen de fondo (diseño de Canva) y dónde van el QR y el número, en fracciones de la imagen.
// labelX/labelY = ancla del ID (labelY null = sin ID); labelSize = alto de la letra / ancho; labelColor null = automático según el fondo.
export type LabelAlign = 'left' | 'center' | 'right'
export type CardTemplateLayout = { qrX: number; qrY: number; qrSize: number; qrBg: string; labelX: number; labelY: number | null; labelSize: number; labelAlign: LabelAlign; labelColor: string | null
  // Placas de láser: QR solo en negro, palabra al centro del QR, texto fijo junto al ID y ancho real de la pieza (mm).
  qrMono: boolean; qrCenter: string | null; tagText: string | null; tagX: number; widthMm: number | null }
export type CardTemplate = CardTemplateLayout & { id: number; name: string; width: number; height: number; lots: number; created: string }

export type OrderStatus = 'Pedido recibido' | 'Preparando' | 'Enviado' | 'Entregado'
export type Order = { id: string; accountId: number; product: ProductKind; qty: number; plan: 'Máster' | 'Plus'; status: OrderStatus; date: string; tracking: string | null; cards: string[] }

export type Account = { id: number; name: string; email: string; phone: string; plan: 'Máster' | 'Plus'; status: 'Activo' | 'Suspendida'; registered: string; businesses: string[]; hasSecurityKey?: boolean; deletionRequested?: string | null; business?: string; logo?: string | null; owner?: string; ownerEmail?: string; mustChangePassword?: boolean; lastLogin?: string | null; country?: Country; trial?: TrialInfo }
export type Country = 'MX' | 'CO'
export type ClientPage = { id: number; name: string; category: string | null; logo: string | null; blocked: boolean }

export type SubStatus = 'Activa' | 'Prueba' | 'Pago pendiente' | 'Por cancelar' | 'Cancelada'
export type Subscription = { accountId: number; plan: 'Máster' | 'Plus'; status: SubStatus; start: string; renewal: string | null; cancelReason?: string | null; cancelComment?: string | null }

export type StaffUser = { id: number; name: string; email: string; role: 'Máster' | 'Administrador' | 'Operador' | 'Vendedor'; status: 'Activo' | 'Inactivo'; country?: Country; activations?: number; linked?: number }

export type CardRow = ClipCard & { account: string | null }
export type TrialInfo = { freeUntil: string | null; daysLeft: number | null; paused: boolean; hasCard: boolean; restartedAt?: string | null; ofAccount?: boolean }
export type CardDetail = CardRow & { trial?: TrialInfo; owner?: { name: string; email: string; phone: string | null } | null; history: { label: string; date: string }[]; templateId?: number | null; chipWifi?: { ssid: string; password: string | null } | null; vendor?: { id: number; name: string } | null }
export type LotRow = Lot & { total: number; programmed: number; assigned: number }
export type OrderRow = Order & { account: string | null; activated: number }
export type AccountStats = { cards: number; today: number; month: number; total: number }

// Mini página del negocio (lo que ve quien toca o escanea la tarjeta).
export type PageSection = 'reviews' | 'links' | 'wifi' | 'menu' | 'promos' | 'loyalty' | 'roulette'
export type RouletteFrequency = 'day' | 'week' | 'month' | 'once'
export type RouletteConfig = { frequency: RouletteFrequency; redeemAfter?: number; redeemDays?: number; title: string | null; prizes: { label: string; chance: number }[] }
export type PageLink = 'instagram' | 'facebook' | 'tiktok' | 'whatsapp' | 'website'
export type WifiSecurity = 'WPA' | 'WEP' | 'nopass'
export type Promo = { title: string; text: string | null; until: string | null; image?: string | null; itemId?: number | null }
// Una clave predefinida (ver TAGS en components/menu/menuModel.ts) o una etiqueta propia del negocio, como texto.
export type MenuTag = string
export type MenuItem = { id?: number; key?: string; name: string; description: string | null; price: number | null; priceNote: string | null; image: string | null; tags: MenuTag[]; available: boolean; featured: boolean }
export type MenuCategory = { id?: number; key?: string; name: string; emoji: string | null; visible?: boolean; items: MenuItem[] }
export type MenuData = { categories: MenuCategory[] }
export type PublicMenu = MenuData & { name: string; category: string | null; photo: string | null; cover: string | null; theme: string; rating: number | null; reviewCount: number | null; reviewUrl: string | null; promos: Promo[]; fileUrl: string | null; ai?: boolean }
export type PageTheme = string
export type BusinessPage = {
  blockedReason?: string | null
  id: number
  accountId: number | null
  name: string
  category: string | null
  placeId: string | null
  googleReviewUrl: string | null
  photoUrl: string | null
  coverUrl?: string | null
  /** Portada y logo que ClipCard tomó solo de Google Maps o del sitio web; se usan si el negocio no sube los suyos. */
  googleCoverUrl?: string | null
  googleLogoUrl?: string | null
  /** Estado de la portada y el logo automáticos (de dónde salió cada uno y el último error). */
  images?: { coverSource: string | null; logoSource: string | null; checkedAt: string | null; attempts: number; error: string | null }
  backgroundUrl: string | null
  theme: PageTheme
  sections: Record<PageSection, boolean>
  links: Record<PageLink, string | null>
  wifi: { ssid: string | null; password: string | null; security: WifiSecurity }
  menu: { url: string | null; ai?: boolean }
  promos: Promo[]
  loyalty: { goal: number; reward: string | null; pin: string | null }
  roulette?: RouletteConfig
  /** Canal de WhatsApp del negocio para recompensas. */
  channel?: WhatsAppChannel
  /** Lo que ve el cliente después de calificar. Vacío = "Gracias por visitarnos". */
  welcomeMessage?: string | null
  cards: number
  updated: string | null
}
export type PageInput = Omit<BusinessPage, 'id' | 'accountId' | 'cards' | 'updated'> & { accountId?: number | null }
export type PublicPage = {
  name: string
  category: string | null
  photo: string | null
  /** cover: la foto llena el círculo (foto de perfil); contain: logo completo. */
  photoFit?: 'cover' | 'contain'
  cover?: string | null
  background?: string | null
  theme: PageTheme
  reviews: { googleUrl: string | null } | null
  links: Partial<Record<PageLink, string>> | null
  wifi: { ssid: string; password: string | null; security: WifiSecurity } | null
  menu: { url: string | null; digital?: boolean } | null
  promos: Promo[] | null
  loyalty: { goal: number; reward: string | null } | null
  roulette?: { title: string | null; frequency: RouletteFrequency; slices: { label: string; color: string; empty: boolean }[] } | null
  channel?: { url: string; afterSpin: boolean; message: string } | null
  /** Link del botón "Comunidad WhatsApp" (canal o comunidad de lealtad). */
  community?: string | null
  welcomeMessage?: string
}
export type WhatsAppChannel = { url: string | null; afterSpin: boolean; message: string | null }
/** Nivel por tarjetas llenas: Bronce (0), Plata (1) y Oro (3+). `toNext` = tarjetas que le faltan para `next`. */
export type LoyaltyLevel = { key: 'bronce' | 'plata' | 'oro'; name: string; next: string | null; toNext: number }
/** `extra`: sellos que sobran (si el negocio bajó la meta) y pasan a la siguiente tarjeta. `paused`: el negocio apagó el programa. */
export type LoyaltyState = { stamps: number; extra: number; paused: boolean; goal: number; reward: string | null; complete: boolean; rewards: number; level: LoyaltyLevel }
export type FeedbackItem = { id: number; pageId: number; card: string | null; rating: number; comment: string | null; contact: string | null; toGoogle: boolean; date: string }
export type FeedbackReport = { total: number; average: number | null; toGoogle: number; byStars: Record<1 | 2 | 3 | 4 | 5, number>; items: FeedbackItem[] }

export type ScanResult =
  | { kind: 'redirect'; url: string }
  | { kind: 'page'; publicId: string; page: PublicPage; mode?: 'full' | 'roulette' }
  | { kind: 'wifi'; ssid: string; password: string | null }
  | { kind: 'inactive'; card: { id: string; publicId: string; status: CardStatus | 'Pausada'; hasOwner?: boolean } }
  | { kind: 'notfound' }
  | { kind: 'blocked' }

/** Red WiFi guardada de una cuenta: se elige al configurar tarjetas; cambiar su clave actualiza todas las que la usan. */
export type WifiNetwork = { id: number; ssid: string; password: string | null; hasPassword: boolean; cards: number }

// Reseñas de Google que trae el servicio "reviews" (o, mientras no corre, las 5 de Places).
export type GoogleReview = { id: string; author: string | null; authorPhoto: string | null; authorUrl: string | null; rating: number; text: string | null; when: string | null; publishedAt: string | null; images: string[]; isNew: boolean }
export type GoogleReviewsState = {
  rating: number | null; count: number | null; breakdown: Record<string, number> | null; title: string | null
  syncedAt: string | null; status: 'ok' | 'en_cola' | 'buscando' | 'error'; error: string | null; source: 'scraper' | 'places'
  saved: number; googleUrl: string | null; reviews: GoogleReview[]
  // Crecimiento: con qué empezó el negocio y su línea de tiempo (días recientes y cierre de cada mes).
  baseline: { rating: number | null; count: number | null; at: string } | null
  history: { date: string; rating: number | null; count: number | null }[]
}

// Opiniones en una sola lista: Google + encuesta de la mini web, cada una con su origen.
export type OpinionKind = 'google' | 'recovered' | 'clip_public' | 'private_good'
export type OpinionFilter = 'all' | 'google' | 'recovered' | '5' | '4' | 'low'
export type OpinionItem = GoogleReview & { kind: OpinionKind; viaClip: boolean; contact?: string | null; card?: string | null }
export type OpinionsFeed = {
  google: Omit<GoogleReviewsState, 'reviews'>
  clip: { recovered: number; sentToGoogle: number; matched: number; total: number; privateAverage: number | null }
  items: OpinionItem[]
}

// Estadísticas de la mini web: clics por botón y reporte mensual.
export type ClickTarget = { target: string; label: string; count: number }
export type ClickStats = { range: 'week' | 'month'; from: string; to: string; total: number; previous: number; targets: ClickTarget[]; daily: { date: string; count: number }[] }
export type MonthlyReport = {
  page: { id: number; name: string; category: string | null; address: string | null }
  month: string; from: string; to: string; generated: string
  totals: { scans: number; scansPrev: number; nfc: number; qr: number; clicks: number; clicksPrev: number; surveys: number; surveysPrev: number; average: number | null; saved: number; toGoogle: number; googleNew: number; googleRating: number | null; googleCount: number | null; googleRatingPrev: number | null; googleCountPrev: number | null; googleBaseRating: number | null; googleBaseCount: number | null; googleBaseAt: string | null }
  daily: { date: string; scans: number; clicks: number }[]
  byHour: number[]
  targets: ClickTarget[]
  byStars: Record<string, number>
  scans: { date: string; card: string | null; src: string }[]
  clicks: { date: string; card: string | null; target: string }[]
  surveys: { date: string; card: string | null; rating: number; comment: string | null; contact: string | null; result: string }[]
  googleReviews: { date: string | null; author: string | null; rating: number; text: string | null }[]
}

// Programa de lealtad: tarjeta digital del cliente y panel del negocio.
export type LoyaltyCardData = LoyaltyState & {
  business: { name: string; category: string | null; photo: string | null; theme: string | null }
  member: { name: string | null; phone: string; token: string }
  url: string
  /** Link de invitación a la Comunidad de WhatsApp del negocio. */
  community: string | null
}
export type LoyaltyMember = LoyaltyState & { token: string; name: string | null; phone: string; lastStampAt: string | null; joinedAt: string | null; canStamp: boolean; levelUp?: string | null }
export type LoyaltySettings = { on: boolean; goal: number; reward: string | null; community: string | null; publicId: string | null }
export type LoyaltyPanel = { settings: LoyaltySettings; members: LoyaltyMember[]; totals: { members: number; stamps: number; rewards: number } }
