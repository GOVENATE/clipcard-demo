// Adónde volver después de iniciar sesión o crear cuenta. Solo rutas internas del cliente.
export function safeNext(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null
  return value.startsWith('/app') || value.startsWith('/activar') ? value : null
}
