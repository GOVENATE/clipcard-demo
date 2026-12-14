import { useEffect, useState } from 'react'

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Número que "cuenta" desde 0 hasta `target` (mini animación de las métricas).
 * Si el usuario pide menos movimiento, o el navegador no anima, muestra el valor final.
 */
export function useCountUp(target: number, duration = 700) {
  const [value, setValue] = useState(() => (reduced() ? target : 0))

  useEffect(() => {
    if (reduced() || target === 0) { setValue(target); return }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    // Respaldo: si los cuadros están en pausa (pestaña en segundo plano), igual se ve el número correcto.
    const done = setTimeout(() => setValue(target), duration + 150)
    return () => { cancelAnimationFrame(frame); clearTimeout(done) }
  }, [target, duration])

  return value
}
