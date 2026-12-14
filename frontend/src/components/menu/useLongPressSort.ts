import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'

type Drag = { from: number; to: number; dy: number; h: number }
type Session = {
  i: number; x: number; y: number; lastY: number; scroll0: number; active: boolean; timer: number; raf: number
  tops: number[]; centers: number[]; h: number; min: number; max: number
}

const HOLD_MS = { mouse: 220, touch: 380 }
const SLOP = 8 // px que se puede mover el dedo antes de que cuente como scroll

/**
 * Ordenar una lista manteniendo presionado y arrastrando (como en iOS), sin librerías.
 * - Dedo: mantener ~0.4 s y mover. Si el dedo se mueve antes, es scroll normal.
 * - Mouse: mantener un instante y arrastrar.
 * Cerca de los bordes de la pantalla, la página se desplaza sola.
 */
export function useLongPressSort(onMove: (from: number, to: number) => void) {
  const rows = useRef<(HTMLElement | null)[]>([])
  const s = useRef<Session | null>(null)
  const dragged = useRef(false)
  const [drag, setDragState] = useState<Drag | null>(null)
  const last = useRef<Drag | null>(null) // el último estado, para aplicarlo una sola vez al soltar
  const setDrag = (d: Drag | null) => { last.current = d; setDragState(d) }
  const onMoveRef = useRef(onMove)
  useEffect(() => { onMoveRef.current = onMove })

  const update = () => {
    const x = s.current
    if (!x?.active) return
    const dy = Math.min(x.max, Math.max(x.min, x.lastY - x.y + (window.scrollY - x.scroll0)))
    const center = x.tops[x.i]! + x.h / 2 + dy
    let to = 0
    x.centers.forEach((c, j) => { if (j !== x.i && c < center) to++ })
    setDrag({ from: x.i, to, dy, h: x.h })
  }

  const blockScroll = (e: TouchEvent) => { if (s.current?.active) e.preventDefault() }

  const end = (commit: boolean) => {
    const x = s.current
    if (!x) return
    clearTimeout(x.timer); cancelAnimationFrame(x.raf)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerCancel)
    document.removeEventListener('touchmove', blockScroll)
    if (x.active) {
      dragged.current = true
      setTimeout(() => { dragged.current = false }, 0) // evita que el "click" al soltar abra el platillo
      const d = last.current
      setDrag(null)
      if (commit && d && d.to !== d.from) onMoveRef.current(d.from, d.to)
    }
    s.current = null
  }

  function onPointerMove(e: PointerEvent) {
    const x = s.current
    if (!x) return
    if (!x.active) { if (Math.hypot(e.clientX - x.x, e.clientY - x.y) > SLOP) end(false); return }
    x.lastY = e.clientY
    update()
  }
  function onPointerUp() { end(true) }
  function onPointerCancel() { end(!!s.current?.active) }

  const start = () => {
    const x = s.current
    if (!x) return
    const rects = rows.current.map(r => r?.getBoundingClientRect())
    if (!rects[x.i]) return
    x.tops = rects.map(r => (r ? r.top + window.scrollY : 0))
    x.centers = rects.map((r, j) => (r ? x.tops[j]! + r.height / 2 : 0))
    x.h = rects[x.i]!.height
    const first = x.tops[0]!, last = rects.length - 1
    x.min = first - x.tops[x.i]!
    x.max = x.tops[last]! + rects[last]!.height - (x.tops[x.i]! + x.h)
    x.active = true
    navigator.vibrate?.(10)
    setDrag({ from: x.i, to: x.i, dy: 0, h: x.h })
    // Cerca de los bordes, desplaza la página para poder llevar el platillo lejos.
    const loop = () => {
      const y = x.lastY, edge = 90
      const speed = y < edge ? -(edge - y) / 6 : y > window.innerHeight - edge - 70 ? (y - (window.innerHeight - edge - 70)) / 6 : 0
      if (speed) { window.scrollBy(0, speed); update() }
      x.raf = requestAnimationFrame(loop)
    }
    x.raf = requestAnimationFrame(loop)
  }

  useEffect(() => () => end(false), []) // eslint-disable-line react-hooks/exhaustive-deps

  const bind = (i: number) => ({
    ref: (el: HTMLElement | null) => { rows.current[i] = el },
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button !== 0 || s.current) return
      s.current = { i, x: e.clientX, y: e.clientY, lastY: e.clientY, scroll0: window.scrollY, active: false, raf: 0, tops: [], centers: [], h: 0, min: 0, max: 0,
        timer: window.setTimeout(start, e.pointerType === 'mouse' ? HOLD_MS.mouse : HOLD_MS.touch) }
      window.addEventListener('pointermove', onPointerMove)
      window.addEventListener('pointerup', onPointerUp)
      window.addEventListener('pointercancel', onPointerCancel)
      document.addEventListener('touchmove', blockScroll, { passive: false })
    },
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    style: styleFor(i),
    'data-dragging': drag?.from === i || undefined,
  })

  function styleFor(i: number): CSSProperties {
    const base: CSSProperties = { WebkitTouchCallout: 'none', userSelect: 'none', WebkitUserSelect: 'none' }
    if (!drag) return base
    if (i === drag.from) return { ...base, transform: `translateY(${drag.dy}px) scale(1.03)`, zIndex: 20, position: 'relative', boxShadow: '0 14px 34px rgba(0,0,0,.18)', borderRadius: 16, background: '#fff', transition: 'box-shadow .2s, transform 0s' }
    const shift = drag.from < drag.to && i > drag.from && i <= drag.to ? -drag.h : drag.to < drag.from && i >= drag.to && i < drag.from ? drag.h : 0
    return { ...base, transform: `translateY(${shift}px)`, transition: 'transform .22s cubic-bezier(.3,.7,.4,1)' }
  }

  /** true justo después de soltar un arrastre: para no abrir el platillo con ese mismo toque. */
  const justDragged = () => dragged.current
  return { bind, dragging: drag !== null, justDragged }
}
