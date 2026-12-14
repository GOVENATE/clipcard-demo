import { useEffect, useState } from 'react'
import { demoInfo, type DemoInfo } from '../api/auth'

import { isDemoBuild } from './isDemo'

// Solo se pregunta en el servidor de la demo (o con VITE_DEMO=true al compilar): en producción no hace ninguna llamada.
export { isDemoBuild }

let cached: Promise<DemoInfo | null> | null = null
export function loadDemo(fresh = false): Promise<DemoInfo | null> {
  if (!isDemoBuild()) return Promise.resolve(null)
  if (!cached || fresh) cached = demoInfo().catch(() => null)
  return cached
}

/** Datos de la demo (null fuera de ella). */
export function useDemo() {
  const [info, setInfo] = useState<DemoInfo | null>(null)
  useEffect(() => {
    let alive = true
    void loadDemo().then(d => { if (alive) setInfo(d) })
    return () => { alive = false }
  }, [])
  return [info, setInfo] as const
}
