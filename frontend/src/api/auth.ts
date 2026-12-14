import { api } from './client'
import type { User } from '../auth/types'

export type Session = User & { token: string }

export const login = (email: string, password: string) =>
  api<Session>('/auth/login', { method: 'POST', body: { email: email.trim().toLowerCase(), password } })
export type OpenSession = { id: number; device: string; ip: string | null; lastUsedAt: string | null; createdAt: string | null; expiresAt: string | null; current: boolean }
export const listSessions = () => api<OpenSession[]>('/auth/sessions')
export const closeSession = (id: number) => api(`/auth/sessions/${id}`, { method: 'DELETE' })
export const closeOtherSessions = () => api('/auth/sessions', { method: 'DELETE' })

export type RegisterInput = { name: string; email: string; phone: string; password: string; terms: boolean; marketing?: boolean; signupToken?: string }

export const register = (input: RegisterInput) => api<Session>('/auth/register', { method: 'POST', body: input })

export const logout = () => api('/auth/logout', { method: 'POST' }).catch(() => undefined)

export const sendResetLink = (email: string) => api('/auth/forgot', { method: 'POST', body: { email } })

export const resetPassword = (token: string, password: string) => api('/auth/reset', { method: 'POST', body: { token, password } })
export const changePassword = (currentPassword: string, password: string) =>
  api('/auth/password', { method: 'POST', body: { current_password: currentPassword, password, password_confirmation: password } })

/** Marca un tutorial guiado como visto (o saltado). */
export const markTour = (tour: 'vendor' | 'client') => api<User>('/auth/tour', { method: 'POST', body: { tour } })

export type SignupLinkInfo = { business: string; logo: string | null; ownerName: string | null; email: string | null; phone: string | null; hasUser: boolean }
export const signupLinkInfo = (token: string) => api<SignupLinkInfo>(`/public/signup/${encodeURIComponent(token)}`)

export const me = () => api<Partial<Session>>('/auth/me')

/** Demo pública (demo.test): entrar con un clic como dueño del negocio de ejemplo. */
export type DemoRole = 'cliente'
export type DemoMiniWeb = { name: string; category: string | null; logo: string | null; cover: string | null; rating: number | null; url: string }
export type DemoInfo = { enabled: true; minutes: number; resetsAt: string; whatsapp: string; roles: { role: DemoRole; label: string; hint: string }[]; miniweb: DemoMiniWeb | null }
export const demoInfo = () => api<DemoInfo>('/demo')
export const demoLogin = (role: DemoRole) => api<Session>('/demo/login', { method: 'POST', body: { role } })
