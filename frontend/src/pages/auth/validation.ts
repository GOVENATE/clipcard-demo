export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
export const isPhone = (v: string) => v.replace(/\D/g, '').length === 10

/** Contraseñas nuevas: mínimo 10 caracteres, con letras y números (igual que el servidor). */
export const PASSWORD_HINT = 'Mínimo 10 caracteres, con letras y números.'
export const passwordError = (v: string): string | null =>
  v.length < 10 || !/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(v) || !/\d/.test(v) ? PASSWORD_HINT : null
