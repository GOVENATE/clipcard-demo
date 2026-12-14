// API del portal del cliente (/api/app): vincular, programar y consultar sus ClipCards.
import { api } from './client'
import type { BusinessPage, CardStatus, Destination, FeedbackReport, GoogleReviewsState, OpinionFilter, OpinionsFeed, PageInput, PlanName, ProductKind, WifiNetwork, ClickStats, MonthlyReport, MenuData, LoyaltyPanel, LoyaltySettings, LoyaltyMember } from './types'

export type MyCard = {
  plateQr?: string | null
  publicId: string
  product: ProductKind
  status: CardStatus
  plan: PlanName | null
  lockedDestination: Destination | null
  name: string | null
  business: string | null
  destination: Destination | null
  destinationUrl: string | null
  wifiSsid: string | null
  wifiPassword: string | null
  wifiNetworkId: number | null
  pageId: number | null
  placeId: string | null
  activatedAt: string | null
  interactions: { today: number; month: number; total: number }
}
export type MyCardDetail = MyCard & { daily: number[] }
export type Summary = {
  name: string
  /** Lo de este mes en sus mini webs (todas sus páginas). */
  modules?: {
    pages: number
    loyalty: { on: boolean; members: number; activeMonth: number; rewards: number }
    menu: { on: boolean; items: number; views: number }
    opinions: { month: number; avg: number | null }
    roulette: { on: boolean; spins: number }
  }
  plan: 'Máster' | 'Plus'
  /** Plan según Stripe y sus tarjetas: "Sin plan activo", "ClipMáster · mes gratis", "ClipMáster", "… · en pausa". */
  planStatus?: { label: string; tone: 'none' | 'trial' | 'active' | 'warn' | 'paused'; active: boolean }
  /** Tarjeta bancaria en Stripe: sin ella, el servicio se pausa al terminar el mes gratis (`freeUntil`). */
  billing?: {
    hasCard: boolean; freeUntil: string | null; paused: boolean
    /** Días completos de prueba que quedan (contados desde que el vendedor la activó, igual que Stripe). */
    daysLeft?: number | null
    subscription?: { status: string; plan: string; renewal: string | null; annual: boolean } | null
    /** Oferta para quien cancela: plan anual con descuento, cobrado de una vez. */
    annualOffer?: { price: number; discount: number }
  }
  businessRequested: boolean
  /** La cuenta tiene clave de seguridad: cambiar tarjetas activas la pide. */
  securityKey?: boolean
  active: number
  unconfigured: number
  today: number
  month: number
  total: number
  /** Escaneos por día de los últimos 7 días (del más viejo a hoy). */
  daily: { date: string; scans: number }[]
  businesses: { name: string; destination: Destination | null; cards: number; total: number }[]
}
export type Place = { placeId: string; name: string; address: string; category: string; rating: number | null; reviews: number; reviewUrl: string; website: string | null; phone: string | null }
export type SetupInput = { name: string; destination: Destination; destinationUrl?: string; wifiNetworkId?: number; wifiSsid?: string; wifiPassword?: string; business?: string; placeId?: string; pageId?: number }

const A = '/app'
const q = encodeURIComponent

export const summary = () => api<Summary>(`${A}/summary`)
export const myCards = () => api<MyCard[]>(`${A}/cards`)
export const myCard = (publicId: string) => api<MyCardDetail>(`${A}/cards/${q(publicId)}`)
// El código de activación basta; la serie (del enlace de la tarjeta) es opcional.
/** `plan`: lo que eligió al activar una tarjeta sin plan (Máster o Plus). Si la tarjeta ya trae plan, se ignora. */
export const claimCard = (code: string, serial?: string, plan?: 'Máster' | 'Plus') => api<MyCard>(`${A}/claim`, { method: 'POST', body: { code, ...(serial ? { serial } : {}), ...(plan ? { plan } : {}) } })
/** Manda la clave de activación al WhatsApp de la cuenta. `sent` = false si aún no está configurado (llega en breve). */
export const requestCode = (publicId: string) => api<{ sent: boolean; linked: boolean; message: string; code?: string }>(`${A}/cards/${q(publicId)}/request-code`, { method: 'POST' })
export const setupCard = (publicId: string, input: SetupInput) => api<MyCard>(`${A}/cards/${q(publicId)}/setup`, { method: 'POST', body: input })
export const updateMyCard = (publicId: string, input: Partial<SetupInput>) => api<MyCard>(`${A}/cards/${q(publicId)}`, { method: 'PATCH', body: input })
export const setMyCardActive = (publicId: string, active: boolean) => api<MyCard>(`${A}/cards/${q(publicId)}/status`, { method: 'POST', body: { active } })
/** Redes WiFi guardadas de la cuenta: se eligen al programar una tarjeta. */
export const myWifi = () => api<WifiNetwork[]>(`${A}/wifi`)
export const updateMyWifi = (id: number, input: { ssid: string; password?: string }) => api<WifiNetwork>(`${A}/wifi/${id}`, { method: 'PUT', body: input })
// `zona`: ciudad, colonia o sucursal (p. ej. "Juriquilla"); limita los resultados de Google a esa zona.
export const searchPlaces = (term: string, zona = '') => api<Place[]>(`${A}/places?q=${q(term)}${zona.trim() ? `&zona=${q(zona.trim())}` : ''}`)
export const myPageClicks = (id: number, range: 'week' | 'month') => api<ClickStats>(`${A}/pages/${id}/clicks?range=${range}`)
export const myPageReport = (id: number, month: string) => api<MonthlyReport>(`${A}/pages/${id}/report?month=${q(month)}`)
export const findSocial = (url: string) => api<{ instagram: string | null; facebook: string | null; tiktok: string | null; whatsapp: string | null; websiteIsSocial?: boolean }>(`${A}/businesses/social?url=${q(url)}`)
export const findImages = (placeId?: string | null, website?: string | null) =>
  api<{ coverUrl: string | null; logoUrl: string | null; coverSource: string | null; logoSource: string | null }>(`${A}/businesses/images?${new URLSearchParams({ ...(placeId ? { placeId } : {}), ...(website ? { website } : {}) })}`)
export const myMenu = (pageId: number) => api<MenuData>(`${A}/pages/${pageId}/menu`)
export const saveMyMenu = (pageId: number, menu: MenuData) => api<MenuData>(`${A}/pages/${pageId}/menu`, { method: 'PUT', body: menu })
export const myLoyalty = (pageId: number) => api<LoyaltyPanel>(`${A}/pages/${pageId}/loyalty`)
export const saveMyLoyalty = (pageId: number, s: Omit<LoyaltySettings, 'publicId'>) => api<LoyaltySettings>(`${A}/pages/${pageId}/loyalty`, { method: 'PUT', body: s })
export const scanLoyalty = (pageId: number, token: string) => api<LoyaltyMember>(`${A}/pages/${pageId}/loyalty/scan/${encodeURIComponent(token)}`)
export const loyaltyAct = (pageId: number, token: string, action: 'stamp' | 'redeem') => api<LoyaltyMember>(`${A}/pages/${pageId}/loyalty/${encodeURIComponent(token)}/${action}`, { method: 'POST' })
export const importMyMenu = (pageId: number, menu: MenuData) => api<MenuData>(`${A}/pages/${pageId}/menu/import`, { method: 'POST', body: menu })
export const myPages = () => api<BusinessPage[]>(`${A}/pages`)
export const createMyPage = (input: PageInput) => api<BusinessPage>(`${A}/pages`, { method: 'POST', body: input })
export const updateMyPage = (id: number, input: PageInput) => api<BusinessPage>(`${A}/pages/${id}`, { method: 'PUT', body: input })
// Negocio (o sucursal) del cliente, con lo que muestra el selector de lugares en Opiniones.
export type MyPlace = { id: number; name: string; googleTitle: string | null; googleConnected: boolean; address: string | null; photo: string | null; rating: number | null; count: number | null; recovered: number }
export const myFeedback = () => api<FeedbackReport & { pages: MyPlace[] }>(`${A}/feedback`)

export const WHATSAPP = '520000000000'
export const whatsappLink = (text: string) => `https://wa.me/${WHATSAPP}?text=${q(text)}`

// Compra de plan: devuelve la URL de Stripe Checkout (mensualidad; con serie de tarjeta nueva, también su precio).
export const checkoutPlan = (plan: 'Máster' | 'Plus', serie?: string, annual = false) =>
  api<{ url: string }>(`${A}/billing/checkout`, { method: 'POST', body: { plan, ...(serie ? { serie } : {}), ...(annual ? { annual: true } : {}) } })
/** Al volver de Stripe: confirma el pago en ese momento (sin esperar el aviso de Stripe). */
export const confirmPlan = (sessionId?: string | null) => api<{ confirmed: boolean }>(`${A}/billing/confirm`, { method: 'POST', body: sessionId ? { sessionId } : {} })
/** Cancelar cuando quiera: sigue hasta el fin de lo pagado. */
export type CancelReason = 'caro' | 'no_uso' | 'problemas' | 'cerre' | 'otro_servicio' | 'otro'
export const cancelPlan = (reason?: CancelReason, comment?: string) => api<{ until: string | null }>(`${A}/billing/cancel`, { method: 'POST', body: { reason, comment: comment || null } })
export const resumePlan = () => api<{ ok?: boolean }>(`${A}/billing/resume`, { method: 'POST' })
export const cancelStats = () => api<{ scans: number; toGoogle: number; saved: number; cards: number }>(`${A}/billing/cancel-stats`)

export const googleReviews = (pageId: number, stars?: number) => api<GoogleReviewsState>(`${A}/pages/${pageId}/google-reviews${stars ? `?stars=${stars}` : ''}`)
export const refreshGoogleReviews = (pageId: number) => api<{ queued: boolean; message: string }>(`${A}/pages/${pageId}/google-reviews/refresh`, { method: 'POST' })
export const opinions = (pageId: number, filter: OpinionFilter = 'all') => api<OpinionsFeed>(`${A}/pages/${pageId}/opinions${filter === 'all' ? '' : `?filter=${filter}`}`)

// Ajustes de la cuenta del negocio.
export type AccountSettings = {
  profile: { name: string; email: string; phone: string | null }
  business: { name: string }
  notifications: { marketing: boolean }
  billing: NonNullable<Summary['billing']>
  planStatus: NonNullable<Summary['planStatus']>
  canManagePayments: boolean
  deletionRequested: string | null
}
export const getSettings = () => api<AccountSettings>(`${A}/settings`)
export const saveProfile = (body: { name: string; email: string; phone: string; currentPassword?: string }) => api<AccountSettings>(`${A}/settings/profile`, { method: 'PATCH', body })
export const saveBusiness = (name: string) => api<AccountSettings>(`${A}/settings/business`, { method: 'PATCH', body: { name } })
export const saveNotifications = (marketing: boolean) => api<AccountSettings>(`${A}/settings/notifications`, { method: 'PATCH', body: { marketing } })
export const requestDeletion = (password: string) => api<AccountSettings>(`${A}/settings/delete-request`, { method: 'POST', body: { password } })
export const billingPortal = () => api<{ url: string }>(`${A}/billing/portal`, { method: 'POST' })

// Instagram del negocio (API oficial de Meta): seguidores y clientes que ClipCard mandó a su Instagram.
export type InstagramReport = {
  enabled: boolean; connected: boolean; username: string | null; syncedAt: string | null; error: string | null
  followers: number | null; gained: number; fromClip: number
  daily: { date: string; followers: number | null; newFollowers: number | null; fromClip: number }[]
}
export const instagramReport = (pageId: number) => api<InstagramReport>(`${A}/pages/${pageId}/instagram`)
export const instagramConnect = (pageId: number) => api<{ url: string }>(`${A}/pages/${pageId}/instagram/connect`, { method: 'POST' })
export const instagramDisconnect = (pageId: number) => api<InstagramReport>(`${A}/pages/${pageId}/instagram`, { method: 'DELETE' })
