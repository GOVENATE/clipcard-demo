import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth, homeFor } from './useAuth'
import { safeNext } from './next'
import type { Role } from './types'
import { isDemoBuild } from '../demo/isDemo'

export function RequireAuth({ role }: { role: Role }) {
  const { user } = useAuth()
  const location = useLocation()
  const from = location.pathname + location.search
  // Demo pública: sin sesión se vuelve a la portada para elegir rol.
  if (!user && isDemoBuild()) return <Navigate to="/" replace />
  if (!user) return role === 'admin'
    ? <Navigate to="/admin/login" replace state={{ from }} />
    : <Navigate to={`/login?next=${encodeURIComponent(from)}`} replace state={{ from }} />
  if (user.mustChangePassword) return <Navigate to="/crear-contrasena" replace />
  if (user.role !== role) return <Navigate to={homeFor(user)} replace />
  return <Outlet />
}

export function GuestOnly() {
  const { user } = useAuth()
  const next = safeNext(useSearchParams()[0].get('next'))
  const { pathname } = useLocation()
  if (!user) return <Outlet />
  // Recién registrado: lo primero es agregar su tarjeta (o saltarlo) en la bienvenida.
  const fresh = user.role === 'client' && pathname === '/crear-cuenta' ? '/app/bienvenida' : homeFor(user)
  return <Navigate to={user.role === 'client' && next ? next : fresh} replace />
}
