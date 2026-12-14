import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../ui'
import { askMenu, track, type MenuChatMessage } from '../../api/admin'
import { fileUrl } from '../../api/client'
import type { MenuItem } from '../../api/types'
import { money, tagInfo } from './menuModel'

const SUGGESTIONS: { icon: string; label: string; q: string }[] = [
  { icon: 'thumb_up', label: 'Recomiéndame', q: '¿Qué me recomiendas?' },
  { icon: 'spa', label: 'Vegetariano', q: '¿Qué opciones vegetarianas hay?' },
  { icon: 'groups', label: 'Para compartir', q: 'Algo para compartir' },
  { icon: 'icecream', label: 'Postres', q: '¿Qué hay de postre?' },
  { icon: 'sell', label: 'Promociones', q: '¿Qué promociones tienen?' },
]

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()

type Part = { kind: 'text'; text: string } | { kind: 'dishes'; items: MenuItem[] }

/** Parte la respuesta en texto y grupos de platillos: las líneas "- Nombre…" que coinciden con un platillo del menú se ven como tarjeta. */
function parse(answer: string, items: { item: MenuItem; key: string }[]): Part[] {
  const parts: Part[] = []
  const push = (p: Part) => {
    const last = parts[parts.length - 1]
    if (p.kind === 'text' && last?.kind === 'text') last.text += `\n${p.text}`
    else if (p.kind === 'dishes' && last?.kind === 'dishes') { if (!last.items.includes(p.items[0])) last.items.push(p.items[0]) }
    else parts.push(p)
  }
  for (const raw of answer.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const bullet = /^[-•*]\s+(.*)$/.exec(line)
    if (bullet) {
      const head = norm(bullet[1].split(/[(:–—$]| - /)[0])
      const hit = items.find(i => head === i.key) ?? items.find(i => head.startsWith(i.key) || (head.length > 4 && i.key.startsWith(head)))
      if (hit) { push({ kind: 'dishes', items: [hit.item] }); continue }
    }
    push({ kind: 'text', text: line })
  }
  return parts
}

/** Asistente IA del menú público, con estilo de chat de iOS: el cliente pregunta y ve los platillos como tarjetas con foto y precio. */
export function MenuAssistant({ publicId, business, photo, items = [], onPick, test }: {
  publicId: string; business: string; photo?: string | null; items?: MenuItem[]; onPick?: (i: MenuItem) => void; test?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<MenuChatMessage[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  // busy: la IA no contestó (sin cuota o caída) · input: la pregunta no se pudo mandar (ej. muy larga).
  const [error, setError] = useState<{ kind: 'busy' | 'input'; text: string } | null>(null)
  const [drag, setDrag] = useState(0)
  const start = useRef<number | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const index = useMemo(() => items.map(item => ({ item, key: norm(item.name) })).sort((a, b) => b.key.length - a.key.length), [items])
  const startedAt = useMemo(() => new Date().toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }), [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // Al llegar una respuesta se ve su inicio (con la pregunta arriba), como en iMessage; si no, se baja al final.
  useEffect(() => {
    const el = list.current
    if (!el) return
    const last = msgs[msgs.length - 1]
    const answer = last?.role === 'assistant' && !error && !busy ? el.querySelector<HTMLElement>(`[data-answer="${msgs.length - 1}"]`) : null
    const top = answer ? answer.offsetTop - el.offsetTop - 64 : el.scrollHeight
    el.scrollTo({ top, behavior: 'smooth' })
  }, [msgs, busy, error])
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open])

  const send = async (q: string) => {
    const content = q.trim().slice(0, 400)
    if (!content || busy) return
    const next = [...msgs, { role: 'user' as const, content }]
    setMsgs(next); setText(''); setError(null); setBusy(true)
    try {
      const r = await askMenu(publicId, next.slice(-6))
      setMsgs(m => [...m, { role: 'assistant', content: r.answer, sig: r.sig }])
    } catch (e) {
      // La pregunta que falló sale de la plática y regresa a la caja, para reintentar sin arrastrar el error.
      setMsgs(msgs); setText(content)
      const msg = (e as Error).message ?? ''
      setError(/muy larga/i.test(msg)
        ? { kind: 'input', text: 'Tu pregunta quedó muy larga. ¿Me la escribes más cortita?' }
        : { kind: 'busy', text: 'Ahorita estoy recibiendo muchas preguntas 😅 Dame un minuto y vuelve a intentarlo. Mientras, todo el menú está a la mano.' })
    } finally { setBusy(false) }
  }
  const endDrag = () => { if (drag > 110) setOpen(false); setDrag(0); start.current = null }

  const avatar = (size: number) => photo
    ? <img src={fileUrl(photo)} alt="" className="shrink-0 rounded-full bg-white object-contain ring-1 ring-black/5" style={{ width: size, height: size }} />
    : <span className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white" style={{ width: size, height: size }}><Icon name="auto_awesome" size={size * 0.5} /></span>

  const dishCard = (i: MenuItem, n: number) => (
    <button key={i.id ?? n} type="button" onClick={() => onPick?.(i)} disabled={!onPick}
      className={`flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-[var(--m-soft)] ${n ? 'border-t border-[var(--m-line)]' : ''} ${i.available ? '' : 'opacity-50'}`}>
      {i.image
        ? <img src={fileUrl(i.image)} alt="" loading="lazy" className="size-14 shrink-0 rounded-xl object-cover" />
        : <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-[var(--m-soft)] text-[var(--m-muted)]"><Icon name="restaurant" size={24} /></span>}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <b className="line-clamp-2 min-w-0 flex-1 text-[15px] font-semibold leading-tight text-[var(--m-text)]">{i.name}</b>
          <span className="shrink-0 text-[15px] font-semibold tabular-nums text-[var(--m-text)]">{money(i.price)}</span>
        </span>
        {i.description && <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-[var(--m-muted)]">{i.description}</span>}
        {(i.tags.length > 0 || i.priceNote || !i.available) && (
          <span className="mt-1 flex flex-wrap items-center gap-1">
            {!i.available && <span className="rounded-full bg-[var(--m-text)] px-2 py-0.5 text-[11px] font-semibold text-[var(--m-bg)]">Agotado</span>}
            {i.priceNote && <span className="rounded-full bg-[var(--m-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--m-muted)]">{i.priceNote}</span>}
            {i.tags.map(t => (
              <span key={t} className={`flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${t === 'picante' ? 'bg-[var(--m-red-bg)] text-[var(--m-red)]' : ['vegano', 'vegetariano', 'saludable'].includes(t) ? 'bg-[var(--m-green-bg)] text-[var(--m-green)]' : ['sin_gluten', 'sin_lactosa', 'sin_azucar'].includes(t) ? 'bg-[var(--m-amber-bg)] text-[var(--m-amber)]' : 'bg-[var(--m-violet-bg)] text-[var(--m-violet)]'}`}>
                <Icon name={tagInfo(t).icon} size={12} />{tagInfo(t).label}
              </span>
            ))}
          </span>
        )}
      </span>
      {onPick && <Icon name="chevron_right" size={20} className="shrink-0 text-[var(--m-faint)]" />}
    </button>
  )

  const bubble = (m: MenuChatMessage, k: number, tail: boolean) => m.role === 'user'
    ? <p key={k} className={`anim-bubble max-w-[78%] self-end whitespace-pre-line rounded-[20px] bg-[#7c3aed] px-3.5 py-2 text-[16px] leading-[1.35] text-white ${tail ? 'rounded-br-[6px]' : ''}`}>{m.content}</p>
    : (
      <div key={k} data-answer={k} className="anim-bubble flex w-full flex-col items-start gap-1.5">
        {parse(m.content, index).map((p, j) => p.kind === 'text'
          ? <p key={j} className="w-fit max-w-[85%] whitespace-pre-line rounded-[20px] rounded-bl-[6px] bg-[var(--m-bubble)] px-3.5 py-2 text-[16px] leading-[1.35] text-[var(--m-text)]">{p.text.replace(/^[-•*]\s+/gm, '• ')}</p>
          : <div key={j} className="w-full overflow-hidden rounded-[18px] bg-[var(--m-card)] shadow-[0_1px_2px_rgba(0,0,0,.06)] ring-1 ring-[var(--m-line)]">{p.items.map(dishCard)}</div>)}
      </div>
    )

  return (
    <>
      {!open && (
        <button type="button" onClick={() => { setOpen(true); track(publicId, 'menu_ai', test) }}
          className="press fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-30 flex h-[52px] items-center gap-2 rounded-full bg-[#7c3aed] pl-4 pr-5 text-[16px] font-semibold text-white shadow-[0_10px_30px_-8px_rgba(124,58,237,.75),0_2px_6px_rgba(0,0,0,.15)]">
          <Icon name="auto_awesome" size={22} />Pregúntale al menú
        </button>
      )}
      {open && createPortal(
        <div className="fixed inset-0 z-50" role="dialog" aria-modal aria-label="Asistente del menú">
          <div className="anim-fade absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="anim-sheet absolute inset-x-0 bottom-0 mx-auto flex h-[92dvh] max-w-2xl flex-col overflow-hidden rounded-t-[14px] bg-[var(--m-bg)] text-[var(--m-text)] shadow-[0_-10px_40px_rgba(0,0,0,.25)] sm:rounded-t-[20px]"
            style={{ transform: drag ? `translateY(${drag}px)` : undefined, transition: start.current === null ? 'transform .3s cubic-bezier(.2,.8,.2,1)' : 'none' }}>

            {/* Encabezado tipo iMessage: asa, contacto al centro y "Listo". */}
            <header className="relative shrink-0 border-b border-[var(--m-line)] bg-[var(--m-bar)] px-4 pb-2.5 pt-2 backdrop-blur-xl"
              onPointerDown={e => { if ((e.target as HTMLElement).closest('button')) return; start.current = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId) }}
              onPointerMove={e => { if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current)) }}
              onPointerUp={endDrag} onPointerCancel={endDrag}>
              <div className="mx-auto mb-2 h-[5px] w-9 rounded-full bg-[var(--m-faint)]" />
              <div className="flex flex-col items-center gap-1">
                {avatar(44)}
                <span className="flex items-center gap-1 text-[13px] font-semibold text-[var(--m-text)]">{business}<Icon name="auto_awesome" size={14} className="text-[#7c3aed]" /></span>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="absolute right-4 top-4 cursor-pointer text-[17px] font-semibold text-[#7c3aed]">Listo</button>
            </header>

            <div ref={list} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-3 py-3">
              {msgs.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
                  <span className="grid size-16 place-items-center rounded-[20px] bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/30"><Icon name="auto_awesome" size={32} /></span>
                  <div>
                    <b className="block text-[22px] font-bold tracking-tight text-[var(--m-text)]">¿Qué se te antoja?</b>
                    <p className="mx-auto mt-1 max-w-[300px] text-[15px] leading-snug text-[var(--m-muted)]">Pregúntame por platillos, precios o recomendaciones de {business}.</p>
                  </div>
                  <div className="grid w-full max-w-[360px] grid-cols-2 gap-2">
                    {SUGGESTIONS.map((s, n) => (
                      <button key={s.q} type="button" onClick={() => send(s.q)}
                        className={`press flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl bg-[var(--m-soft)] px-3 py-3 text-left text-[14px] font-semibold text-[var(--m-text)] active:bg-[var(--m-line)] ${n === SUGGESTIONS.length - 1 ? 'col-span-2 justify-center' : ''}`}>
                        <Icon name={s.icon} size={20} className="text-[#7c3aed]" />{s.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <p className="py-1 text-center text-[12px] font-medium text-[var(--m-muted)]"><b className="font-semibold">Hoy</b> {startedAt}</p>
                  {msgs.map((m, k) => bubble(m, k, msgs[k + 1]?.role !== m.role))}
                </>
              )}
              {busy && (
                <span className="anim-bubble flex w-fit items-center gap-1 self-start rounded-[20px] rounded-bl-[6px] bg-[var(--m-bubble)] px-4 py-3" aria-label="Escribiendo">
                  {[0, 1, 2].map(i => <span key={i} className="size-2 animate-bounce rounded-full bg-[var(--m-muted)]" style={{ animationDelay: `${i * 140}ms` }} />)}
                </span>
              )}
              {error && (
                <div className="anim-bubble flex w-full flex-col items-start gap-2" role="status">
                  <p className="w-fit max-w-[85%] rounded-[20px] rounded-bl-[6px] bg-[var(--m-bubble)] px-3.5 py-2 text-[16px] leading-[1.35] text-[var(--m-text)]">{error.text}</p>
                  {error.kind === 'busy' && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => void send(text)} disabled={!text.trim()}
                        className="press flex cursor-pointer items-center gap-1.5 rounded-full bg-[#7c3aed] px-4 py-2 text-[14px] font-semibold text-white disabled:opacity-50">
                        <Icon name="refresh" size={18} />Intentar de nuevo
                      </button>
                      <button type="button" onClick={() => setOpen(false)}
                        className="press flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--m-line)] bg-[var(--m-card)] px-4 py-2 text-[14px] font-semibold text-[var(--m-text)]">
                        <Icon name="restaurant_menu" size={18} className="text-[#7c3aed]" />Ver el menú
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Barra de escribir tipo iMessage. */}
            <div className="shrink-0 border-t border-[var(--m-line)] bg-[var(--m-bar)] px-3 pb-[max(.6rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl">
              {msgs.length > 0 && !busy && (
                <div className="-mx-3 mb-2 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]">
                  {SUGGESTIONS.map(s => (
                    <button key={s.q} type="button" onClick={() => send(s.q)} className="flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[var(--m-line)] bg-[var(--m-card)] px-3 py-1.5 text-[13px] font-semibold text-[var(--m-text)]">
                      <Icon name={s.icon} size={15} className="text-[#7c3aed]" />{s.label}
                    </button>
                  ))}
                </div>
              )}
              <form className="flex items-end gap-2" onSubmit={e => { e.preventDefault(); void send(text) }}>
                <div className="flex min-h-[38px] flex-1 items-center rounded-full border border-[var(--m-faint)] bg-[var(--m-card)] pl-4 pr-1 focus-within:border-[#7c3aed]">
                  <input ref={input} value={text} onChange={e => setText(e.target.value)} maxLength={400} placeholder="Pregunta sobre el menú" enterKeyHint="send"
                    className="min-w-0 flex-1 bg-transparent py-2 text-[16px] text-[var(--m-text)] outline-none placeholder:text-[var(--m-muted)]" />
                  <button type="submit" disabled={busy || !text.trim()} aria-label="Enviar"
                    className="grid size-[30px] shrink-0 cursor-pointer place-items-center rounded-full bg-[#7c3aed] text-white transition-opacity disabled:opacity-0">
                    <Icon name="arrow_upward" size={20} />
                  </button>
                </div>
              </form>
              <p className="mt-1.5 text-center text-[11px] text-[var(--m-muted)]">Responde con IA a partir del menú. Para alergias, confirma con el personal.</p>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
