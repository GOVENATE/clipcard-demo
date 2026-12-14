import { createContext, useContext } from 'react'
import type * as authApi from '../api/auth'
import type { User } from './types'

export type AuthState = {
  user: User | null
  login: (email: string, password: string, remember: boolean) => Promise<User>
  register: (input: authApi.RegisterInput) => Promise<User>
  /** Demo pública: entra con el usuario de ejemplo del rol elegido. */
  demoLogin: (role: authApi.DemoRole) => Promise<User>
  logout: () => void
  /** Ya creó su contraseña: se quita el aviso de la sesión guardada. */
  passwordChanged: () => void
  /** Después de cambiar nombre o correo en Ajustes: se actualiza la sesión guardada. */
  /** Ya vio o saltó el tutorial: se guarda en el servidor y en la sesión. */
  tourSeen: (tour: 'vendor' | 'client') => void
  profileUpdated: (patch: { name?: string; email?: string }) => void
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}

export const homeFor = (u: User) => (u.role === 'admin' ? '/admin' : u.role === 'vendor' ? '/vendedor' : '/app')
