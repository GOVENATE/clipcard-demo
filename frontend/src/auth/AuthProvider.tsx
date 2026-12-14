import { useEffect, useState, type ReactNode } from 'react'
import { AuthContext, type AuthState } from './useAuth'
import * as authApi from '../api/auth'
import type { Session } from '../api/auth'

const KEY = 'clipcard.session'

function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY)
    const session = raw ? JSON.parse(raw) : null
    return session?.token ? session : null // sesiones anteriores al backend no traen token
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Session | null>(readSession)
  // Al abrir: se refrescan rol, país y permisos del servidor (p. ej. si lo hicieron Máster o le cambiaron el país).
  useEffect(() => {
    if (!user?.token) return
    authApi.me().then(fresh => setUser(cur => {
      if (!cur) return cur
      const u = { ...cur, ...fresh }
      for (const store of [localStorage, sessionStorage]) { try { if (store.getItem(KEY)) store.setItem(KEY, JSON.stringify(u)) } catch { /* sin almacenamiento */ } }
      return u
    })).catch(() => undefined)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const persist = (u: Session, remember: boolean) => {
    ;(remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(u))
    setUser(u)
  }

  const value: AuthState = {
    user,
    async login(email, password, remember) {
      const u = await authApi.login(email, password)
      persist(u, remember)
      return u
    },
    async demoLogin(role) {
      const u = await authApi.demoLogin(role)
      persist(u, true)
      return u
    },
    async register(input) {
      const u = await authApi.register(input)
      persist(u, true)
      return u
    },
    profileUpdated(patch) {
      if (!user) return
      const u = { ...user, ...patch }
      for (const store of [localStorage, sessionStorage]) { try { if (store.getItem(KEY)) store.setItem(KEY, JSON.stringify(u)) } catch { /* sin almacenamiento */ } }
      setUser(u)
    },
    tourSeen(tour) {
      if (!user) return
      const u = { ...user, tours: { ...user.tours, [tour]: true } }
      for (const store of [localStorage, sessionStorage]) { try { if (store.getItem(KEY)) store.setItem(KEY, JSON.stringify(u)) } catch { /* sin almacenamiento */ } }
      setUser(u)
      void authApi.markTour(tour).catch(() => undefined)
    },
    passwordChanged() {
      if (!user) return
      const u = { ...user, mustChangePassword: false }
      for (const store of [localStorage, sessionStorage]) { try { if (store.getItem(KEY)) store.setItem(KEY, JSON.stringify(u)) } catch { /* sin almacenamiento */ } }
      setUser(u)
    },
    logout() {
      void authApi.logout()
      localStorage.removeItem(KEY)
      sessionStorage.removeItem(KEY)
      setUser(null)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
