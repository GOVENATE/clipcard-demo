// API de vendedores (/api/vendor): eligen el plan de una tarjeta sin activar y ven sus ventas.
import { api, apiForm } from './client'
import type { PlanName } from './types'
import type { AccessInfo } from '../components/scan/CustomerAccess'

export type VendorCard = {
  id: string
  publicId: string
  status: string
  plan: PlanName | null
  product?: string
  linked: boolean
  programmed: boolean
  /** false = pieza solo con QR (sin chip). */
  nfc?: boolean
  canActivate: boolean
  problem: string | null
  activatedAt: string | null
  business?: string | null
  prices?: Record<string, number>
}
/** Planes que se activan en campo: ClipMáster y ClipPlus. */
export type VendorPlan = 'Máster' | 'Plus'

const q = encodeURIComponent
export const vendorCard = (publicId: string) => api<VendorCard>(`/vendor/cards/${q(publicId)}`)
export const vendorActivate = (publicId: string, plan: VendorPlan) => api<VendorCard>(`/vendor/cards/${q(publicId)}/activate`, { method: 'POST', body: { plan } })
/** Resumen del vendedor: tarjetas, su ganancia y el dinero que cobró. */
export type SalesSummary = {
  assigned: number; available: number; activated: number
  earned: number; pending: number; paid: number
  collected: number; cash: number; transfer: number; cashToDeposit: number
  goal: number | null; monthSales: number; goalProgress: number | null
  nextTier: { cards: number; amount: number; missing: number } | null
  bonusPending: number; bonusEarned: number; bonusMonth: number
}
export type PayMethod = 'efectivo' | 'transferencia' | 'gratis'
export type VendorSale = {
  id: string; publicId: string; plan: PlanName | null; business: string | null
  state: 'disponible' | 'activada'; activatedAt: string | null
  price: number | null; method: PayMethod | null; deposited: boolean | null
  commission: number | null; commissionPaid: boolean | null; hasOwner: boolean; status?: string
  name?: string | null; mine?: boolean; canFix?: boolean; canUndo?: boolean
  product?: string; wifi?: string | null; linkedTo?: string | null
}
export type VendorPayout = { id: number; amount: number; cards: number; note: string | null; paidAt: string }
export type VendorSales = { summary: SalesSummary; rate: number; tiers?: { cards: number; amount: number }[]; prices: Record<string, number>; cards: VendorSale[]; payouts: VendorPayout[] }
export const vendorSales = () => api<VendorSales>('/vendor/sales')
/** Acceso del cliente de una tarjeta vendida, para enviárselo de nuevo; `reset` genera una contraseña temporal nueva. */
export const vendorAccess = (publicId: string) => api<AccessInfo>(`/vendor/cards/${q(publicId)}/access`)
export const vendorResetAccess = (publicId: string) => api<AccessInfo>(`/vendor/cards/${q(publicId)}/access/reset`, { method: 'POST' })

// "Activar la tarjeta": el vendedor la configura y registra el cobro; siempre sin cuenta (el dueño la vincula después).
/** Placa WiFi que se liga al negocio (incluida, sin otro cobro). */
export type PlateInput = { publicId: string; ssid: string; password?: string }
export type OnboardInput = {
  withoutAccount: true
  payment: { method: PayMethod; amount: number; reference?: string }
  setup?: 'wifi'
  plate?: PlateInput
  wifi?: { ssid: string; password?: string }
  page?: { name: string; category?: string | null; placeId?: string | null; googleReviewUrl?: string | null; links?: Record<string, string | null>; sections?: Record<string, boolean> }
}
export type OnboardResult = {
  customer: { name: string; email: string; phone: string; tempPassword: string | null; existing: boolean } | null
  card: { id: string; publicId: string; plan: PlanName | null; activationCode: string | null }
  sale: { price: number; method: PayMethod; commission: number }
  loginUrl: string
  plate?: { publicId: string; ssid: string; qr: string | null } | null
}
export const vendorOnboard = (publicId: string, input: OnboardInput) => api<OnboardResult>(`/vendor/cards/${q(publicId)}/onboard`, { method: 'POST', body: input })
export type VendorPlace = { placeId: string; name: string; address: string; category: string; rating: number | null; reviewUrl: string; website: string | null; phone: string | null }
export const vendorPlaces = (term: string, zona = '') => api<VendorPlace[]>(`/vendor/places?q=${q(term)}${zona.trim() ? `&zona=${q(zona.trim())}` : ''}`)
export const vendorSocial = (url: string) => api<{ instagram: string | null; facebook: string | null; tiktok: string | null; whatsapp: string | null; websiteIsSocial?: boolean }>(`/vendor/businesses/social?url=${q(url)}`)
export const vendorImages = (placeId?: string | null, website?: string | null) =>
  api<{ coverUrl: string | null; logoUrl: string | null; coverSource: string | null; logoSource: string | null }>(`/vendor/businesses/images?${new URLSearchParams({ ...(placeId ? { placeId } : {}), ...(website ? { website } : {}) })}`)
export const vendorUpload = (file: File) => { const f = new FormData(); f.append('file', file); return apiForm<{ url: string }>('/vendor/uploads', f).then(r => r.url) }

// Copiar una tarjeta a otras suyas y corregir errores (quitar negocio / deshacer, hasta 7 días).
export type CloneCheck = { input: string; id: string | null; publicId: string | null; problem: string | null }
export const vendorCloneCheck = (publicId: string, ids: string[]) => api<CloneCheck[]>(`/vendor/cards/${q(publicId)}/clone/check`, { method: 'POST', body: { ids } })
export const vendorClone = (publicId: string, ids: string[], label?: string, startAt?: number) =>
  api<{ count: number; cards: { id: string; publicId: string | null; name: string | null }[] }>(`/vendor/cards/${q(publicId)}/clone`, { method: 'POST', body: { ids, label: label || null, startAt } })
export const vendorRemoveBusiness = (publicId: string) => api<{ ok: true }>(`/vendor/cards/${q(publicId)}/remove-business`, { method: 'POST' })
export const vendorUndo = (publicId: string) => api<{ ok: true }>(`/vendor/cards/${q(publicId)}/undo`, { method: 'POST' })

/** Revisar chip: el chip de su tarjeta traía otro ID; se le grabó el suyo y el UID pasa a esta tarjeta. */
export const vendorFixChip = (publicId: string, uid: string) => api<{ moved: string | null }>(`/vendor/cards/${q(publicId)}/fix-chip`, { method: 'POST', body: { uid } })

/** Liga una de sus placas WiFi a un negocio que ya activó. */
export const vendorAddPlate = (businessPublicId: string, plate: PlateInput) =>
  api<{ publicId: string; ssid: string; qr: string | null }>(`/vendor/cards/${q(businessPublicId)}/plate`, { method: 'POST', body: { plate: plate.publicId, ssid: plate.ssid, password: plate.password } })
/** Placas WiFi libres (cualquier vendedor puede usarlas). */
export const vendorPlates = () => api<string[]>('/vendor/plates')
