// Sin imports a propósito: lo usa también api/client.ts.
/** Panel de la demo pública: compilado con VITE_DEMO=true o abierto en demo.<dominio>. */
export const isDemoBuild = () => import.meta.env.VITE_DEMO === 'true' || location.hostname.startsWith('demo.')
