import { isDemoBuild } from '../demo/isDemo'

// Capa de acceso a la API de Laravel (Sanctum con token). En desarrollo Vite redirige /api al backend.
export const API_URL = import.meta.env.VITE_API_URL ?? '/api'
const SESSION_KEY = 'clipcard.session'

export class ApiError extends Error {
  field?: string
  code?: string
  constructor(message: string, field?: string, code?: string) {
    super(message)
    this.field = field
    this.code = code
  }
}

export const getToken = (): string | undefined => {
  try {
    const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw).token : undefined
  } catch {
    return undefined
  }
}

// Clave de seguridad: cuando el servidor responde 423 (code=security_key), la app la pide una vez y repite la petición.
// Se guarda solo en esta pestaña (sessionStorage) mientras la sesión siga abierta.
const KEY_STORE = 'clipcard.securityKey'
type KeyAsker = (message: string) => Promise<string | null>
let askKey: KeyAsker | null = null
export const setSecurityKeyAsker = (fn: KeyAsker | null) => { askKey = fn }
/** País que Máster eligió ver en el panel (MX, CO o todos). Lo usa el backend con la cabecera X-Country. */
export const COUNTRY_STORE = 'clipcard.country'
export const viewCountry = () => { try { return localStorage.getItem(COUNTRY_STORE) ?? '' } catch { return '' } }
const storedKey = () => { try { return sessionStorage.getItem(KEY_STORE) ?? undefined } catch { return undefined } }

export async function api<T = void>(path: string, opts: { method?: string; body?: unknown } = {}, retry = true): Promise<T> {
  const token = getToken()
  const securityKey = storedKey()
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers: { Accept: 'application/json', ...(opts.body !== undefined && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }), ...(securityKey && { 'X-Security-Key': securityKey }), ...(viewCountry() && { 'X-Country': viewCountry() }) },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    })
  } catch {
    throw new ApiError('No pudimos conectar con el servidor. Revisa tu conexión.')
  }
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  // Contraseña temporal: el servidor no deja usar nada hasta crear la propia.
  if (res.status === 423 && data?.code === 'change_password') {
    if (location.pathname !== '/crear-contrasena') location.assign('/crear-contrasena')
    throw new ApiError(data.message ?? 'Crea tu propia contraseña para continuar.')
  }
  if (res.status === 423 && data?.code === 'security_key') {
    try { sessionStorage.removeItem(KEY_STORE) } catch { /* sin almacenamiento */ }
    const key = retry && askKey ? await askKey(data.message) : null
    if (key) { try { sessionStorage.setItem(KEY_STORE, key) } catch { /* sin almacenamiento */ } return api<T>(path, opts, false) }
    throw new ApiError(data.message ?? 'Hace falta tu clave de seguridad.', 'securityKey', 'security_key')
  }
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) {
      localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY)
      location.assign(isDemoBuild() ? '/' : '/login') // en la demo: a la portada para elegir rol
    }
    const field = data?.errors ? Object.keys(data.errors)[0] : undefined
    throw new ApiError((field && data.errors[field][0]) || data?.message || 'Ocurrió un error. Intenta de nuevo.', field, data?.code)
  }
  return data as T
}

// Para subir archivos (multipart) y bajar binarios (imágenes) con el mismo token.
export async function apiForm<T>(path: string, form: FormData): Promise<T> {
  const token = getToken()
  const res = await fetch(`${API_URL}${path}`, { method: 'POST', body: form, headers: { Accept: 'application/json', ...(token && { Authorization: `Bearer ${token}` }) } })
    .catch(() => { throw new ApiError('No pudimos conectar con el servidor. Revisa tu conexión.') })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const field = data?.errors ? Object.keys(data.errors)[0] : undefined
    throw new ApiError((field && data.errors[field][0]) || data?.message || 'Ocurrió un error. Intenta de nuevo.', field)
  }
  return data as T
}

export async function apiBlob(path: string): Promise<Blob> {
  const token = getToken()
  const res = await fetch(`${API_URL}${path}`, { headers: { ...(token && { Authorization: `Bearer ${token}` }) } })
    .catch(() => { throw new ApiError('No pudimos conectar con el servidor. Revisa tu conexión.') })
  if (!res.ok) throw new ApiError('No se pudo cargar el archivo.')
  return res.blob()
}

/**
 * Archivos subidos (foto, logo, menú): el servidor guarda la dirección completa con su APP_URL, que en local es
 * http://localhost:8010 y no abre desde el celular ni desde https. Se reescribe para que siempre pase por la API actual.
 */
export const fileUrl = <T extends string | null | undefined>(url: T): T => {
  if (!url) return url
  const m = url.match(/\/api(\/public\/files\/[A-Za-z0-9]{32}\.[a-z]+)$/)
  return (m ? `${API_URL}${m[1]}` : url) as T
}
