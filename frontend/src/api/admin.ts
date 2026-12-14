import { api, apiBlob, apiForm, API_URL } from './client'
import type { MenuData, PublicMenu, AccountStats, Account, BusinessPage, CardDetail, CardTemplate, CardTemplateLayout, CardRow, CardStatus, Destination, FeedbackReport, Lot, LotRow, Order, OrderRow, OrderStatus, PageInput, PlanName, ProductKind, ScanResult, StaffUser, Subscription, ClipCard, WifiNetwork, GoogleReviewsState, OpinionFilter, OpinionsFeed, ClickStats, MonthlyReport, TrialInfo, ClientPage, Country, LoyaltyCardData } from './types'

export type { CardTemplate, CardTemplateLayout, ClipCard, Lot,Order, Account, Subscription, StaffUser, CardStatus, ProductKind, OrderStatus, Destination, ScanResult } from './types'

// Dirección pública que se graba en NFC/QR. En producción es example.com; en pruebas locales se cambia
// con VITE_PUBLIC_BASE / VITE_PUBLIC_PROTO en frontend/.env.local (ver .env.example).
export const PUBLIC_BASE = (import.meta.env.VITE_PUBLIC_BASE as string | undefined) || 'example.com/r/'
/** false en un panel local: lo que se imprima o grabe desde ahí llevaría una dirección que no sirve fuera de esta red. */
export const isProductionLink = PUBLIC_BASE.startsWith('example.com/')
export const PUBLIC_PROTO = (import.meta.env.VITE_PUBLIC_PROTO as string | undefined) || 'https'
export const tcId = (n: number) => `TC-${String(n).padStart(4, '0')}`

const A = '/admin'
const q = encodeURIComponent

export const dashboard = () => api<{
  total: number; active: number; available: number; pending: number; assigned: number; disabled: number
  interactions: number; pendingOrders: number; daily: number[]
  activity: { title: string; sub: string; when: string }[]
  sales: { activated: number; collected: number; cashToDeposit: number; pending: number; vendors: number; withVendors: number }
  recentOrders: (Order & { account: string | null })[]
}>(`${A}/dashboard`)

export const analytics = () => api<{
  daily: number[]; hourly: number[]; bySource: { nfc: number; qr: number }
  byDestination: [string, number][]; topCards: CardRow[]
  clicks: { total: number; targets: { target: string; label: string; count: number }[]; pages: { id: number; name: string; count: number }[] }
}>(`${A}/analytics`)

export const listCards = () => api<CardRow[]>(`${A}/cards`)
export const getCard = (id: string) => api<CardDetail>(`${A}/cards/${q(id)}`)
export const setCardStatus = (ids: string[], status: CardStatus) => api(`${A}/cards/status`, { method: 'POST', body: { ids, status } })
export const updateCard = (id: string, patch: { name?: string; destination?: Destination; destinationUrl?: string; accountId?: number; pageId?: number; plan?: PlanName | null; publicId?: string }) =>
  api(`${A}/cards/${q(id)}`, { method: 'PATCH', body: patch })
// Borra los datos de la tarjeta y genera un código de activación nuevo. Con clearChip también libera el chip registrado.
/** Clave de seguridad de 6 dígitos de la cuenta (se ve una sola vez). */
export const setSecurityKey = (accountId: number) => api<{ securityKey: string }>(`${A}/accounts/${accountId}/security-key`, { method: 'POST' })
export const removeSecurityKey = (accountId: number) => api(`${A}/accounts/${accountId}/security-key`, { method: 'DELETE' })
export const blockCard = (id: string, blocked: boolean, reason?: string) => api<ClipCard>(`${A}/cards/${q(id)}/block`, { method: 'POST', body: { blocked, reason } })
export const deletePage = (id: number) => api(`${A}/pages/${id}`, { method: 'DELETE' })
export const blockPage = (id: number, blocked: boolean, reason?: string) => api<BusinessPage>(`${A}/pages/${id}/block`, { method: 'POST', body: { blocked, reason } })
export type LinkRow = { source: 'Tarjeta' | 'Página'; sourceId: string | number; owner: string | null; kind: string; url: string; domain: string; blocked: boolean; problem: string | null }
export const listLinks = () => api<LinkRow[]>(`${A}/links`)
/** mode=info: borra solo lo configurado y la tarjeta sigue registrada. mode=new: la deja como nueva (cuenta, plan y clave nuevos). */
export const resetCard = (id: string, mode: 'info' | 'new', clearChip = false) =>
  api<CardDetail>(`${A}/cards/${q(id)}/reset`, { method: 'POST', body: { mode, clearChip } })
/** Quita el cliente (la cuenta): se queda el negocio, el estado y el vendedor; se agrega de nuevo con su ID y clave. */
export const removeClient = (id: string) => api<CardDetail>(`${A}/cards/${q(id)}/remove-client`, { method: 'POST' })
/** Restaura la copia guardada antes del último borrado. */
export const restoreCard = (id: string) => api<CardDetail>(`${A}/cards/${q(id)}/restore`, { method: 'POST' })
/** Copia la configuración de una tarjeta a otras (ids) o a las libres de un lote; `label` numera los nombres ("Mesa 2"…). */
export const cloneCard = (id: string, input: { ids?: string[]; lotId?: string; label?: string; startAt?: number }) =>
  api<{ count: number; cards: ClipCard[] }>(`${A}/cards/${q(id)}/clone`, { method: 'POST', body: input })
export const assignCard = (input: { cardId: string; accountId: number | null; name: string; business: string; category?: string; destination: Destination; destinationUrl?: string; pageId?: number; wifiNetworkId?: number; wifiSsid?: string; wifiPassword?: string }) =>
  api<ClipCard>(`${A}/cards/${q(input.cardId)}/assign`, { method: 'POST', body: input })
/** Asigna varias piezas al mismo negocio y contenido; con más de una, `name` se numera ("Mesa 1", "Mesa 2"…). Todo o nada. */
export const assignCards = (input: Omit<Parameters<typeof assignCard>[0], 'cardId'> & { ids: string[] }) =>
  api<{ count: number; cards: ClipCard[] }>(`${A}/cards/assign-bulk`, { method: 'POST', body: input })
/** Redes WiFi guardadas de una cuenta (sin cuenta: las que no tienen). */
export const listWifi = (accountId: number | null) => api<WifiNetwork[]>(`${A}/wifi${accountId ? `?accountId=${accountId}` : ''}`)
export const saveWifi = (input: { ssid: string; password?: string; accountId?: number | null }) => api<WifiNetwork>(`${A}/wifi`, { method: 'POST', body: input })
// `zona`: ciudad, colonia o sucursal (p. ej. "Juriquilla"); limita los resultados de Google a esa zona.
export const searchBusinesses = (term: string, zona = '') =>
  api<{ placeId?: string; name: string; address: string; category: string; rating: number; url: string; website: string | null; phone: string | null }[]>(`${A}/businesses?q=${q(term)}${zona.trim() ? `&zona=${q(zona.trim())}` : ''}`)

export const businessSocial = (url: string) =>
  api<{ instagram: string | null; facebook: string | null; tiktok: string | null; whatsapp: string | null; websiteIsSocial?: boolean }>(`${A}/businesses/social?url=${q(url)}`)
/** Portada y logo del negocio elegido (Google, Facebook o su sitio web), ya guardados, para llenar el formulario. */
export const businessImages = (placeId?: string | null, website?: string | null) =>
  api<{ coverUrl: string | null; logoUrl: string | null; coverSource: string | null; logoSource: string | null }>(`${A}/businesses/images?${new URLSearchParams({ ...(placeId ? { placeId } : {}), ...(website ? { website } : {}) })}`)

export const listLots = () => api<LotRow[]>(`${A}/lots`)
export const getLot = (id: string) => api<Lot & { cards: ClipCard[] }>(`${A}/lots/${q(id)}`)
export const nextCardNumber = () => api<{ next: number }>(`${A}/lots/next-number`).then(r => r.next)
export const addLotCards = (lotId: string, body: { publicIds?: string[]; qty?: number }) =>
  api<{ created: string[]; skipped: { id: string; reason: string }[] }>(`${A}/lots/${q(lotId)}/cards`, { method: 'POST', body })
export const deleteCard = (id: string) => api<void>(`${A}/cards/${q(id)}`, { method: 'DELETE' })
export const createLot = (input: { name: string; qty: number; publicIds?: string[]; chip: string; product: ProductKind; notes: string; templateId?: number | null }) =>
  api<Lot>(`${A}/lots`, { method: 'POST', body: input })
/** Lote de piezas solo con QR (sin chip): quedan listas sin grabar nada. */
export const setLotQrOnly = (lotId: string) => api<Lot & { cards: ClipCard[] }>(`${A}/lots/${q(lotId)}/qr-only`, { method: 'POST' })
export const NO_NFC = 'Sin NFC'
export const setLotTemplate = (lotId: string, templateId: number | null) =>
  api<Lot>(`${A}/lots/${q(lotId)}/template`, { method: 'PUT', body: { templateId } })

// Plantillas de impresión
export const listTemplates = () => api<CardTemplate[]>(`${A}/templates`)
/** Lo más pesado que acepta el servidor para la imagen de una plantilla. */
export const templateLimits = () => api<{ maxUploadKb: number; printDpi: number }>(`${A}/templates/limits`)
export const createTemplate = (name: string, image: File, layout: CardTemplateLayout) => {
  const f = new FormData()
  f.append('name', name); f.append('image', image)
  for (const [k, v] of Object.entries(layout)) if (v !== null) f.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v))
  return apiForm<CardTemplate>(`${A}/templates`, f)
}
export const updateTemplate = (id: number, patch: Partial<CardTemplateLayout> & { name?: string }) =>
  api<CardTemplate>(`${A}/templates/${id}`, { method: 'PUT', body: patch })
export const deleteTemplate = (id: number) => api(`${A}/templates/${id}`, { method: 'DELETE' })
// La imagen se baja con el token y se cachea en memoria: sirve para <img> y para dibujar en canvas sin problemas de CORS.
const templateImages = new Map<number, Promise<string>>()
// `v` evita que el navegador muestre una imagen vieja guardada con el mismo id (p. ej. tras reinstalar plantillas).
const IMG_V = Date.now().toString(36)
export const templateImageUrl = (id: number) => {
  if (!templateImages.has(id)) templateImages.set(id, apiBlob(`${A}/templates/${id}/image?v=${IMG_V}`).then(b => URL.createObjectURL(b)).catch(e => { templateImages.delete(id); throw e }))
  return templateImages.get(id)!
}

/** Lo que lleva el QR impreso de una tarjeta: el mismo enlace que su chip, marcado como escaneo de QR. */
export const qrUrl = (publicId: string) => `${PUBLIC_PROTO}://${PUBLIC_BASE}${publicId}?src=qr`
/** El mismo QR con la dirección real de producción, aunque el panel sea de pruebas. */
export const prodQrUrl = (publicId: string) => `https://example.com/r/${publicId}?src=qr`

export const nextToProgram = (lotId: string) => api<{ card: ClipCard | null; done: number; total: number }>(`${A}/lots/${q(lotId)}/next`)
export const programCard = (id: string, uid: string) => api<ClipCard>(`${A}/cards/${q(id)}/program`, { method: 'POST', body: { uid } })
// Revisa que el chip no sea de otra tarjeta, sin guardar nada: se usa antes de grabarlo.
export const checkChip = (id: string, uid: string) => api<ClipCard>(`${A}/cards/${q(id)}/program`, { method: 'POST', body: { uid, dryRun: true } })
// La grabación falló: suelta el chip sin tocar la configuración de la tarjeta.
export const releaseChip = (id: string) => api<ClipCard>(`${A}/cards/${q(id)}/release-chip`, { method: 'POST' })

export const listOrders = () => api<OrderRow[]>(`${A}/orders`)
export const getOrder = (id: string) => api<Order & { account: Account; cardList: ClipCard[] }>(`${A}/orders/${q(id.replace('#', ''))}`)
export const setOrderStatus = (id: string, status: OrderStatus, tracking?: string) =>
  api(`${A}/orders/${q(id.replace('#', ''))}`, { method: 'PATCH', body: { status, ...(tracking !== undefined && { tracking }) } })

export const listAccounts = () => api<(Account & AccountStats)[]>(`${A}/accounts`)
export const getAccount = (id: number) => api<Account & AccountStats & { cardList: ClipCard[]; orders: Order[]; subscription: Subscription | null; trial: TrialInfo; pages: ClientPage[]; events: { cardId: string; text: string; date: string | null }[]; billing: { freeUntil: string | null; daysLeft: number | null; paused: boolean; hasCard: boolean; subscription: { status: string; plan: string; renewal: string | null; annual: boolean } | null } }>(`${A}/accounts/${id}`)
export const updateAccount = (id: number, body: { owner?: string; business?: string; email?: string; phone?: string; country?: Country }) => api(`${A}/accounts/${id}`, { method: 'PUT', body })
export const deleteAccount = (id: number) => api(`${A}/accounts/${id}`, { method: 'DELETE' })
export const accountTempPassword = (id: number, password?: string) => api<{ email: string; password: string }>(`${A}/accounts/${id}/temp-password`, { method: 'POST', body: password ? { password } : {} })
/** Reinicia los 30 días de prueba: de la cuenta, o desde una tarjeta (la de su cuenta o, sin cuenta, la de la tarjeta). */
export const restartAccountTrial = (id: number) => api<TrialInfo>(`${A}/accounts/${id}/restart-trial`, { method: 'POST' })
export const restartCardTrial = (id: string) => api<CardDetail>(`${A}/cards/${q(id)}/restart-trial`, { method: 'POST' })
export const setAccountPlan = (id: number, plan: string) => api<{ plan: string }>(`${A}/accounts/${id}/plan`, { method: 'PUT', body: { plan } })
export const listSubscriptions = () => api<(Subscription & { account: string; cards: number })[]>(`${A}/subscriptions`)

export const listStaff = () => api<StaffUser[]>(`${A}/staff`)
export const setStaffStatus = (id: number, status: StaffUser['status']) => api(`${A}/staff/${id}`, { method: 'PATCH', body: { status } })
export const inviteStaff = (u: Omit<StaffUser, 'id' | 'status'> & { country?: 'MX' | 'CO' }) => api<StaffUser & { tempPassword: string }>(`${A}/staff`, { method: 'POST', body: u })

// Perfil y ajustes todavía no tienen endpoint.
export const save = () => new Promise<void>(r => setTimeout(r, 400))

// Programación NFC. Con Web NFC (Chrome en Android, solo HTTPS) lee y escribe tarjetas reales;
// en escritorio no existe, y ahí se simula para poder probar el flujo.
type NdefReader = { scan(o?: { signal?: AbortSignal }): Promise<void>; write(m: unknown, o?: { overwrite?: boolean; signal?: AbortSignal }): Promise<void>; onreading: ((e: { serialNumber: string; message: { records: unknown[] } }) => void) | null; onreadingerror: (() => void) | null }
const newReader = () => new (window as unknown as { NDEFReader: new () => NdefReader }).NDEFReader()
export const nfcSupported = () => 'NDEFReader' in window

/** El enlace grabado en el chip (registro "url" o "text"), para identificar la tarjeta aunque su UID no esté registrado. */
function urlFromRecords(records: unknown[]): string | null {
  for (const r of records as { recordType?: string; data?: DataView; encoding?: string }[]) {
    if ((r.recordType === 'url' || r.recordType === 'absolute-url' || r.recordType === 'text') && r.data) {
      try { return new TextDecoder(r.encoding || 'utf-8').decode(r.data) } catch { /* registro raro */ }
    }
  }
  return null
}

// Retener el NFC: mientras la página escucha, Android no abre el enlace del chip en el navegador.
// Lo usa el flujo de entrega del vendedor, porque la tarjeta suele quedarse junto al celular después de leerla.
// Se cuenta quién lo pide y se suelta unos segundos después de que nadie lo necesita (cambiar de pantalla no deja hueco).
let hold: { ctl: AbortController; users: number; release?: ReturnType<typeof setTimeout> } | null = null
export function holdNfc(): () => void {
  if (!nfcSupported()) return () => {}
  if (hold) { clearTimeout(hold.release); hold.users++ }
  else {
    const ctl = new AbortController()
    const reader = newReader()
    reader.onreading = () => {} // se ignora: solo es para que el sistema no abra el enlace
    reader.onreadingerror = () => {}
    hold = { ctl, users: 1 }
    // Sin permiso concedido todavía (o sin gesto), falla en silencio; el primer "Tocar con NFC" lo concede.
    reader.scan({ signal: ctl.signal }).catch(() => { if (hold?.ctl === ctl) hold = null })
  }
  let done = false
  return () => {
    if (done || !hold) return
    done = true
    const h = hold
    if (--h.users > 0) return
    h.release = setTimeout(() => { if (hold === h && h.users <= 0) { h.ctl.abort(); hold = null } }, 8000)
  }
}

export async function scanTag(timeoutMs = 20000) {
  const reader = newReader()
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    return await new Promise<{ uid: string; hasData: boolean; url: string | null }>((resolve, reject) => {
      reader.onreading = e => resolve({ uid: e.serialNumber.toUpperCase(), hasData: e.message.records.length > 0, url: urlFromRecords(e.message.records) })
      reader.onreadingerror = () => reject(new Error('read'))
      ctl.signal.addEventListener('abort', () => reject(new Error('timeout')))
      reader.scan({ signal: ctl.signal }).catch(reject)
    })
  } finally { clearTimeout(timer); ctl.abort() }
}

export async function writeUrl(url: string, timeoutMs = 15000) {
  await newReader().write({ records: [{ recordType: 'url', data: url }] }, { overwrite: true, signal: AbortSignal.timeout(timeoutMs) })
}

// Conexión automática al WiFi: registro "application/vnd.wfa.wsc" (Wi-Fi Simple Configuration) seguido del enlace de la tarjeta.
// Android conecta al tocar con la pantalla encendida; el enlace queda como respaldo para iPhone.
const tlv = (type: number, value: Uint8Array) => Uint8Array.from([type >> 8, type & 255, value.length >> 8, value.length & 255, ...value])
export function wifiRecord(ssid: string, password: string | null) {
  const enc = new TextEncoder()
  const open = !password
  const cred = tlv(0x100e, Uint8Array.from([
    ...tlv(0x1026, Uint8Array.from([1])),
    ...tlv(0x1045, enc.encode(ssid)),
    ...tlv(0x1003, Uint8Array.from([0, open ? 1 : 0x20])), // autenticación: abierta o WPA2-Personal
    ...tlv(0x100f, Uint8Array.from([0, open ? 1 : 8])), // cifrado: ninguno o AES
    ...tlv(0x1027, enc.encode(password ?? '')),
    ...tlv(0x1020, Uint8Array.from([0xff, 0xff, 0xff, 0xff, 0xff, 0xff])),
  ]))
  return { recordType: 'mime', mediaType: 'application/vnd.wfa.wsc', data: cred }
}
export async function writeWifi(ssid: string, password: string | null, url: string, timeoutMs = 15000) {
  await newReader().write({ records: [wifiRecord(ssid, password), { recordType: 'url', data: url }] }, { overwrite: true, signal: AbortSignal.timeout(timeoutMs) })
}

// Borra lo escrito en el chip: lo sobrescribe con un mensaje NDEF vacío (el chip queda en blanco).
export async function eraseTag(timeoutMs = 15000) {
  await newReader().write({ records: [{ recordType: 'empty' }] }, { overwrite: true, signal: AbortSignal.timeout(timeoutMs) })
}

// Sesión NFC continua: escucha tarjeta tras tarjeta y escribe con el mismo lector mientras la tarjeta
// sigue cerca, así un solo toque lee y graba. `ready` debe esperarse desde un clic (pide el permiso NFC).
export type NfcSession = { ready: Promise<void>; write(url: string): Promise<void>; erase(): Promise<void>; stop(): void }
export function startNfcSession(onTag: (t: { uid: string; hasData: boolean; url: string | null }) => void, onError: () => void): NfcSession {
  const reader = newReader()
  const ctl = new AbortController()
  reader.onreading = e => onTag({ uid: e.serialNumber.toUpperCase(), hasData: e.message.records.length > 0, url: urlFromRecords(e.message.records) })
  reader.onreadingerror = onError
  return {
    ready: reader.scan({ signal: ctl.signal }),
    write: url => reader.write({ records: [{ recordType: 'url', data: url }] }, { overwrite: true, signal: AbortSignal.timeout(8000) }),
    erase: () => reader.write({ records: [{ recordType: 'empty' }] }, { overwrite: true, signal: AbortSignal.timeout(8000) }),
    stop: () => ctl.abort(),
  }
}

// Simulación para escritorio (sin Web NFC).
export const detectChip = () => new Promise<{ chip: string; uid: string; writable: boolean }>(resolve =>
  setTimeout(() => resolve({ chip: 'NTAG215', uid: `04:${Array.from({ length: 6 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0').toUpperCase()).join(':')}`, writable: true }), 1000))

// Qué incluye una tarjeta sin activar: lo usa /activar para mostrar solo lo que se compró.
export type CardOffer = { found: boolean; plan?: PlanName | null; lockedDestination?: Destination | null }
export const cardOffer = (publicId: string) => api<CardOffer>(`/public/activation/${q(publicId)}`)

// Lo que ve quien escanea el QR o toca la tarjeta. Registra la interacción y devuelve a dónde ir.
// `track = false` cuando el backend ya registró el escaneo (redirección desde /r/ del backend con t=0).
export const recordScan = (publicId: string, src: string | null, track = true) => {
  const qs = new URLSearchParams({ ...(src ? { src } : {}), ...(track ? {} : { t: '0' }) }).toString()
  return api<ScanResult>(`/public/r/${q(publicId)}${qs ? `?${qs}` : ''}`)
}
// Menú digital público (categorías visibles con sus platillos).
export const publicMenu = (publicId: string) => api<PublicMenu>(`/public/r/${q(publicId)}/menu`)
// sig: firma del servidor en cada respuesta del asistente; sin ella, el servidor descarta ese mensaje del historial.
export type MenuChatMessage = { role: 'user' | 'assistant'; content: string; sig?: string }
export const askMenu = (publicId: string, messages: MenuChatMessage[]) => api<{ answer: string; sig: string }>(`/public/r/${q(publicId)}/menu/ask`, { method: 'POST', body: { messages } })
export const joinLoyalty = (publicId: string, name: string, phone: string) =>
  api<{ token: string; url: string; whatsappSent: boolean; welcome: number }>(`/public/r/${q(publicId)}/loyalty/join`, { method: 'POST', body: { name, phone } })
export const loyaltyCard = (publicId: string, token: string) => api<LoyaltyCardData>(`/public/r/${q(publicId)}/loyalty/card/${q(token)}`)

export const adminMenu = (pageId: number) => api<MenuData>(`${A}/pages/${pageId}/menu`)
export const saveAdminMenu = (pageId: number, menu: MenuData) => api<MenuData>(`${A}/pages/${pageId}/menu`, { method: 'PUT', body: menu })
export const importAdminMenu = (pageId: number, menu: MenuData) => api<MenuData>(`${A}/pages/${pageId}/menu/import`, { method: 'POST', body: menu })
// Encuesta de la mini página: guarda la calificación y devuelve el enlace de reseña de Google.
export const sendFeedback = (publicId: string, input: { rating: number; comment?: string; contact?: string; toGoogle?: boolean }) =>
  api<{ ok: true; googleUrl: string | null }>(`/public/r/${q(publicId)}/feedback`, { method: 'POST', body: input })

// Clic dentro de la mini web (redes, promociones, WiFi…). Va con sendBeacon para que se mande aunque la página se cierre
// al abrir Instagram o WhatsApp; en texto plano para que el navegador no pida permiso previo (CORS). Nunca falla en pantalla.
export const track = (publicId: string, target: string, test = false) => {
  try {
    const url = `${API_URL}/public/r/${q(publicId)}/click`
    const body = JSON.stringify({ target, test })
    if (navigator.sendBeacon?.(url, new Blob([body], { type: 'text/plain' }))) return
    void fetch(url, { method: 'POST', body, headers: { 'Content-Type': 'text/plain' }, keepalive: true }).catch(() => {})
  } catch { /* sin registro, sin error */ }
}

// Programa de lealtad (sellos): lo consulta el cliente y el negocio sella o canjea con su PIN.
// Foto de Google Maps del negocio: se pide en vivo, con su autor. null si no tiene.
export const businessPhoto = (publicId: string) =>
  api<{ photo: { url: string; author: string | null; authorUrl: string | null } | null }>(`/public/r/${q(publicId)}/photo`)
// Sube el menú (PDF o foto) y devuelve su enlace. `scope`: panel del admin o del cliente.
export const uploadMenu = (file: File, scope: 'admin' | 'app') => {
  const f = new FormData()
  f.append('file', file)
  return apiForm<{ url: string }>(scope === 'admin' ? `${A}/uploads` : '/app/uploads', f).then(r => r.url)
}

// Mini páginas (admin).
export type AdminPage = BusinessPage & { account: string | null }
export const listPages = () => api<AdminPage[]>(`${A}/pages`)
export const adminPageImages = (id: number) => api<{ page: BusinessPage; reasons: string[] }>(`${A}/pages/${id}/images`, { method: 'POST' })
export const adminPageClicks = (id: number, range: 'week' | 'month') => api<ClickStats>(`${A}/pages/${id}/clicks?range=${range}`)
export const adminPageReport = (id: number, month: string) => api<MonthlyReport>(`${A}/pages/${id}/report?month=${q(month)}`)
export const getPage = (id: number) => api<AdminPage & { cardList: { id: string; publicId: string; name: string | null; status: CardStatus }[]; feedback: FeedbackReport }>(`${A}/pages/${id}`)
export const createPage = (input: PageInput) => api<BusinessPage>(`${A}/pages`, { method: 'POST', body: input })
export const updatePage = (id: number, input: PageInput) => api<BusinessPage>(`${A}/pages/${id}`, { method: 'PUT', body: input })
export type AddCardsResult = { moved: string[]; rejected: { id: string; reason: string }[]; warnings: { id: string; reason: string }[] }
/** Agrega tarjetas a una mini web. Con force se mueven aunque sean de otra cuenta. */
export const addCardsToPage = (id: number, cardIds: string[], force = false) => api<AddCardsResult>(`${A}/pages/${id}/cards`, { method: 'POST', body: { cardIds, force } })
export const removeCardFromPage = (id: number, cardId: string) => api(`${A}/pages/${id}/cards/${encodeURIComponent(cardId)}`, { method: 'DELETE' })

export const googleReviews = (pageId: number, stars?: number) => api<GoogleReviewsState>(`${A}/pages/${pageId}/google-reviews${stars ? `?stars=${stars}` : ''}`)
export const refreshGoogleReviews = (pageId: number) => api<{ queued: boolean; message: string }>(`${A}/pages/${pageId}/google-reviews/refresh`, { method: 'POST' })
export const opinions = (pageId: number, filter: OpinionFilter = 'all') => api<OpinionsFeed>(`${A}/pages/${pageId}/opinions${filter === 'all' ? '' : `?filter=${filter}`}`)

// Ventas en campo: vendedores, tarjetas entregadas, cobros y comisiones
export type CommissionVendor = {
  id: number; name: string; email: string
  assigned: number; available: number; activated: number
  earned: number; pending: number; pendingCards: number; paid: number
  collected: number; cash: number; transfer: number; cashToDeposit: number
  status?: string
  phone: string | null; zone: string | null; goal: number | null; rate: number; ownRate: number | null
  monthSales: number; goalProgress: number | null
  nextTier: { cards: number; amount: number; missing: number } | null
  bonusPending: number; bonusEarned: number; bonusMonth: number
}
export type BonusTier = { cards: number; amount: number }
export type SalesRange = 'week' | 'month' | 'year'
type SalesPeriodTotals = { sales: number; free: number; collected: number; commissions: number }
export type SalesStats = {
  range: SalesRange; from: string; to: string
  totals: SalesPeriodTotals; previous: SalesPeriodTotals
  pending: { cashToDeposit: number; commissions: number }
  series: { date: string; sales: number; amount: number }[]
  plans: { master: { sales: number; amount: number }; plus: { sales: number; amount: number } }
  ranking: { id: number; name: string; zone: string | null; status: string; sales: number; free: number; collected: number; commission: number; bonus: number; goal: number | null; monthSales: number; goalProgress: number | null }[]
}
export type SaleRow = { id: number; date: string; cardId: string; publicId: string | null; business: string | null; plan: string; price: number; method: 'efectivo' | 'transferencia' | 'gratis'; deposited: boolean; vendorId: number; vendor: string; commission: number | null }
export type VendorProfile = { name?: string; email?: string; phone?: string | null; zone?: string | null; goal?: number | null; commission?: number | null }
export const createVendor = (v: VendorProfile & { name: string; email: string }) => api<{ id: number; name: string; email: string; phone: string | null; tempPassword: string }>(`${A}/vendors`, { method: 'POST', body: v })
export const deleteVendor = (id: number) => api(`${A}/vendors/${id}`, { method: 'DELETE' })
export const updateVendor = (id: number, v: VendorProfile) => api<CommissionVendor>(`${A}/vendors/${id}`, { method: 'PATCH', body: v })
export const salesStats = (range: SalesRange) => api<SalesStats>(`${A}/sales/stats?range=${range}`)
export const updateSale = (id: number, body: { method?: SaleRow['method']; price?: number; vendorId?: number }) =>
  api<{ ok: true }>(`${A}/sales/${id}`, { method: 'PATCH', body })
export const salesHistory = (p: { range: SalesRange; vendor?: number | null; q?: string; page?: number }) =>
  api<{ total: number; page: number; more: boolean; rows: SaleRow[] }>(`${A}/sales/history?${new URLSearchParams({ range: p.range, page: String(p.page ?? 1), ...(p.vendor ? { vendor: String(p.vendor) } : {}), ...(p.q?.trim() ? { q: p.q.trim() } : {}) })}`)
export const saveBonusTiers = (tiers: BonusTier[]) => api<{ tiers: BonusTier[] }>(`${A}/sales/bonus-tiers`, { method: 'PUT', body: { tiers } })
export type CommissionCard = {
  id: string; publicId: string; plan: string | null; business: string | null; state: 'disponible' | 'activada'; activatedAt: string | null
  price: number | null; method: 'efectivo' | 'transferencia' | 'gratis' | null; deposited: boolean | null; commission: number | null; commissionPaid: boolean | null; hasOwner: boolean
}
export type SalesTotals = Pick<CommissionVendor, 'assigned' | 'available' | 'activated' | 'pending' | 'paid' | 'collected' | 'cash' | 'transfer' | 'cashToDeposit'>
export const commissions = () => api<{ rate: number; prices: Record<string, number>; tiers: BonusTier[]; totals: SalesTotals; vendors: CommissionVendor[] }>(`${A}/commissions`)
export const saveSalesSettings = (input: { commission?: number; priceMaster?: number; pricePlus?: number }) => api<{ rate: number; prices: Record<string, number> }>(`${A}/sales-settings`, { method: 'PUT', body: input })
export const vendorCommissions = (id: number) => api<CommissionVendor & { cards: CommissionCard[]; payouts: { id: number; amount: number; cards: number; note: string | null; paidAt: string }[] }>(`${A}/commissions/${id}`)
export const payVendor = (id: number, note?: string) => api<CommissionVendor & { paid: number; cards: number }>(`${A}/commissions/${id}/pay`, { method: 'POST', body: { note } })
export const assignCardsToVendor = (id: number, input: { ids?: string[]; from?: string; to?: string }) =>
  api<CommissionVendor & { added: number; cards: string[]; rejected: { id: string; reason: string }[] }>(`${A}/vendors/${id}/cards`, { method: 'POST', body: input })
export const unassignCard = (vendorId: number, cardId: string) => api(`${A}/vendors/${vendorId}/cards/${encodeURIComponent(cardId)}`, { method: 'DELETE' })
export const cashReceived = (id: number) => api<CommissionVendor & { received: number }>(`${A}/vendors/${id}/cash-received`, { method: 'POST' })

/** Revisar chip (admin): el UID pasa a esta tarjeta y la otra queda para grabarse de nuevo. */
export const fixChip = (id: string, uid: string) => api<{ moved: string | null }>(`/admin/cards/${encodeURIComponent(id)}/fix-chip`, { method: 'POST', body: { uid } })

export type ClientLink = { url: string; token: string; business: string; logo: string | null; expiresAt: string | null; ownerName: string | null; email: string | null; phone: string | null; hasUser: boolean }
export const accountClientLink = (id: number) => api<ClientLink>(`${A}/accounts/${id}/client-link`, { method: 'POST' })
export const cardClientLink = (id: string) => api<ClientLink>(`${A}/cards/${encodeURIComponent(id)}/client-link`, { method: 'POST' })

export type BlockedDomain = { id: number; pattern: string; type: 'domain' | 'word' | 'tld'; reason: string | null; active: boolean }
export const blockedDomains = () => api<BlockedDomain[]>(`${A}/blocked-domains`)
export const addBlockedDomain = (b: { pattern: string; type: BlockedDomain['type']; reason?: string }) => api<BlockedDomain>(`${A}/blocked-domains`, { method: 'POST', body: b })
export const toggleBlockedDomain = (id: number, active: boolean) => api<BlockedDomain>(`${A}/blocked-domains/${id}`, { method: 'PATCH', body: { active } })
export const deleteBlockedDomain = (id: number) => api(`${A}/blocked-domains/${id}`, { method: 'DELETE' })

// ---- Ruleta de premios (mini web pública y panel del negocio) ----
export type RouletteState = { canSpin: boolean; nextAt: string | null; once: boolean; last: { prize: string | null; code: string | null; date: string; redeemFrom?: string | null; expiresAt?: string | null; redeemedAt?: string | null } | null }
export type RouletteResult = { index: number; won: boolean; prize: string; code: string | null; redeemFrom?: string | null; expiresAt?: string | null; nextAt: string | null }
export const rouletteState = (publicId: string, device: string) => api<RouletteState>(`/public/r/${encodeURIComponent(publicId)}/roulette?device=${encodeURIComponent(device)}`)
export const rouletteSpin = (publicId: string, device: string) => api<RouletteResult>(`/public/r/${encodeURIComponent(publicId)}/roulette/spin`, { method: 'POST', body: { device } })
export type RouletteSpinRow = { id: number; prize: string | null; code: string | null; date: string; redeemedAt: string | null; redeemFrom?: string | null; expiresAt?: string | null }
export const myRouletteSpins = (pageId: number) => api<{ total: number; today: number; winners: number; redeemed: number; channelClicks: number; hasChannel: boolean; spins: RouletteSpinRow[] }>(`/app/pages/${pageId}/roulette`)
export const redeemRoulette = (pageId: number, code: string) => api<RouletteSpinRow>(`/app/pages/${pageId}/roulette/redeem`, { method: 'POST', body: { code } })

export type DeviceNotification = { id: number; device: string; package: string; appName: string | null; title: string | null; text: string | null; postedAt: string | null }
export type DeviceNotificationApp = { package: string; appName: string | null; total: number }
export const deviceNotifications = (p: { package?: string; q?: string } = {}) =>
  api<{ items: DeviceNotification[]; apps: DeviceNotificationApp[] }>(`${A}/device-notifications?package=${q(p.package ?? '')}&q=${q(p.q ?? '')}`)

// ---------- Interesados (MiniWeb de prueba de los anuncios y landing) ----------
export type LeadStatus = 'nuevo' | 'contactado' | 'piloto' | 'cliente' | 'descartado'
export type Lead = {
  id: number; name: string | null; email: string | null; phone: string | null; business: string | null; source: string; interest: string | null; interestLabel: string | null
  status: LeadStatus; notes: string | null; accountId: number | null; channel: string | null; utm: Record<string, string> | null; date: string
  demo: { url: string; views: number; expired: boolean; category: string | null; address: string | null; rating: number | null; reviews: number | null } | null
}
export type LeadList = { leads: Lead[]; counts: Record<LeadStatus, number>; channels: Record<string, number> }
export const leads = (f: { status?: string; channel?: string; q?: string } = {}) =>
  api<LeadList>(`/admin/leads?${new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString()}`)
export const updateLead = (id: number, input: { status?: LeadStatus; notes?: string | null }) => api<Lead>(`/admin/leads/${id}`, { method: 'PATCH', body: input })
export const convertLead = (id: number) => api<{ link: { url: string; business: string; expiresAt: string | null }; lead: Lead }>(`/admin/leads/${id}/convert`, { method: 'POST' })
