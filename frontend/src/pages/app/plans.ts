// Qué incluye cada plan. Lo usan la pantalla de activación y el inicio del cliente (la landing repite lo mismo en su SERVICE_PLANS).
// Precios por sucursal en MXN con IVA incluido. Sin activación: la primera suscripción tiene el primer mes gratis.
export const MASTER_PRICE = 299
export const PLUS_PRICE = 599
export const TRIAL_DAYS = 30

export type PlanId = 'master' | 'plus'
export type PlanName = 'Máster' | 'Plus'

// Por ahora solo se vende ClipMáster; ClipPlus (lealtad) queda fuera del catálogo hasta que se relance.
export const PLANS: { id: PlanId; plan: PlanName; name: string; monthly: number; tagline: string; features: string[] }[] = [
  {
    id: 'master',
    plan: 'Máster',
    name: 'ClipMáster',
    monthly: MASTER_PRICE,
    tagline: 'Todo para que te encuentren y te califiquen',
    features: [
      'Mini sitio web con todas tus opciones',
      'WiFi con acceso directo',
      'Reseñas inteligentes: a Google solo llegan las de 4 y 5 estrellas',
      'Hasta 4 promociones activas',
      'WhatsApp, Instagram, Facebook y TikTok',
      'Menú digital',
      'Auditoría básica de tu perfil de Google (GMB)',
    ],
  },
]

export const planInfo = (plan: string | null | undefined) => PLANS.find(p => p.plan === plan) ?? PLANS[0]

export const priceLine = (p: { monthly: number }) => `$${p.monthly} MXN al mes · IVA incluido · primer mes gratis`

// Todas las cuentas tienen analítica completa (ya no existe un plan solo WiFi).
export const isPaidPlan = (plan: string) => plan === 'Máster' || plan === 'Plus'
