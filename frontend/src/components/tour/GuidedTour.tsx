import { useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Icon } from '../ui'

export type TourStep = {
  icon: string
  title: string
  text: string
  /** Selector CSS del elemento que se resalta; si no existe o no se ve, el paso sale sin resaltar. */
  target?: string
  /** Pantalla a la que lleva el paso: el tutorial navega solo hasta allá antes de explicar. */
  route?: string
  /** Primer paso que pregunta si quiere el recorrido: "Empezar" o "Saltar". */
  intro?: boolean
}

const PAD = 8

// Primer elemento visible que coincide (hay menús de escritorio y de celular a la vez).
const findTarget = (sel?: string) => sel ? [...document.querySelectorAll<HTMLElement>(sel)].find(e => e.getClientRects().length > 0) : undefined

/**
 * Tutorial guiado de primera vez: tarjetitas con pasos que resaltan partes de la pantalla.
 * `onClose` se llama al terminar o al saltar; quien lo usa guarda que ya lo vio.
 */
export function GuidedTour({ steps, onClose }: { steps: TourStep[]; onClose: () => void }) {
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const step = steps[i]!
  const last = i === steps.length - 1

  // Si el paso tiene pantalla propia, el tutorial lleva ahí al usuario.
  useEffect(() => { if (step.route && pathname !== step.route) navigate(step.route) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps

  // Busca lo que se resalta; si la pantalla recién se abrió, reintenta unos instantes hasta que aparezca.
  useLayoutEffect(() => {
    let timer = 0, tries = 0, detach = () => {}
    const attach = () => {
      const el = findTarget(step.target)
      if (!el) {
        if (step.target && tries++ < 20) timer = window.setTimeout(attach, 100)
        else setRect(null)
        return
      }
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      const update = () => setRect(el.getBoundingClientRect())
      update()
      const t = window.setTimeout(update, 450) // después de que termine el scroll suave
      window.addEventListener('resize', update)
      window.addEventListener('scroll', update, true)
      detach = () => { window.clearTimeout(t); window.removeEventListener('resize', update); window.removeEventListener('scroll', update, true) }
    }
    if (!step.target) setRect(null)
    attach()
    return () => { window.clearTimeout(timer); detach() }
  }, [step.target, i, pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // La tarjeta se pone arriba si lo resaltado está en la mitad de abajo, para no taparlo.
  const top = rect ? rect.top + rect.height / 2 > window.innerHeight / 2 : false

  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Tutorial">
      {rect
        ? <div className="pointer-events-none absolute rounded-2xl ring-2 ring-white transition-all duration-300"
            style={{ left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2, boxShadow: '0 0 0 9999px rgba(10,15,26,.6)' }} />
        : <div className="absolute inset-0 bg-ink/60" />}
      {/* Bloquea los toques en lo de atrás mientras dura el tutorial. */}
      <div className="absolute inset-0" />
      <div key={i} className={`anim-pop absolute left-1/2 w-[min(92vw,420px)] -translate-x-1/2 rounded-3xl bg-white p-5 shadow-2xl ${top ? 'top-4' : 'bottom-4'}`}>
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary"><Icon name={step.icon} size={24} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[18px] font-semibold leading-tight">{step.title}</h2>
            <p className="mt-1 text-[14px] leading-snug text-muted">{step.text}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex gap-1.5" aria-hidden="true">
            {steps.map((_, n) => <span key={n} className={`h-1.5 rounded-full transition-all ${n === i ? 'w-5 bg-primary' : 'w-1.5 bg-line'}`} />)}
          </div>
          <div className="flex items-center gap-2">
            {!last && <button type="button" onClick={onClose} className="h-10 cursor-pointer rounded-xl px-3 text-[14px] font-semibold text-muted hover:text-ink">Saltar</button>}
            {i > 0 && !step.intro && <Button variant="secondary" size="sm" onClick={() => setI(i - 1)}>Atrás</Button>}
            <Button size="sm" onClick={() => (last ? onClose() : setI(i + 1))}>{step.intro ? 'Empezar' : last ? 'Listo' : 'Siguiente'}</Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
