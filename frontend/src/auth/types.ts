export type Role = 'client' | 'admin' | 'vendor'

export type User = {
  id: number
  name: string
  email: string
  phone: string
  role: Role
  plan?: 'basic' | 'premium'
  /** Entró con contraseña temporal: debe crear la suya antes de usar el sistema. */
  mustChangePassword?: boolean
  staffRole?: string | null
  country?: 'MX' | 'CO'
  isMaster?: boolean
  /** Tutoriales guiados que ya vio o saltó. */
  tours?: { vendor?: boolean; client?: boolean }
}
