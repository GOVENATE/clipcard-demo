import type { LoyaltyLevel } from '../../api/types'

/** Color de cada nivel: el sello se pinta del color del nivel del cliente. */
export const LEVEL_COLOR: Record<LoyaltyLevel['key'], string> = { bronce: '#c2703d', plata: '#8b95a5', oro: '#d4a017' }
