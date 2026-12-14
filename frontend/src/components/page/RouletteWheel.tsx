import { useEffect, useState } from 'react'
import { rouletteSpin, rouletteState, type RouletteResult, type RouletteState } from '../../api/admin'
import type { PublicPage, RouletteFrequency } from '../../api/types'
import { BrandIcon } from '../ui'

type Slices = NonNullable<PublicPage['roulette']>['slices']

/** Identificador del celular (para respetar "cada cuánto se puede girar"). */
function deviceId(): string {
  const KEY = 'clipcard.device'
  try {
    let id = localStorage.getItem(KEY)
    if (!id) { id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`; localStorage.setItem(KEY, id) }
    return id
  } catch { return `tmp-${Date.now()}` }
}

const when = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
const short = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' })

/** Aviso de cuándo se canjea el premio: casi siempre no el mismo día, para que el cliente regrese. */
function redeemText(from?: string | null, until?: string | null): string | null {
  if (!from || !until) return null
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const f = new Date(from), u = new Date(until)
  if (u < new Date()) return `Venció el ${short(until)}.`
  const sameDay = f.toDateString() === u.toDateString()
  const range = sameDay ? `el ${short(from)}` : `del ${short(from)} al ${short(until)}`
  return f > today ? `Canjéalo ${range}. Hoy no aplica: ¡regresa y trae a alguien!` : `Canjéalo ${sameDay ? 'hoy' : `hasta el ${short(until)}`}.`
}

/** Ruleta de premios de la mini web: gira, el servidor decide el premio y muestra el folio para canjearlo. */
/** Parte el texto de una casilla en 2 renglones (corta por palabra). */
function twoLines(s: string, max = 13): string[] {
  if (s.length <= max) return [s]
  const words = s.split(' ')
  let a = ''
  while (words.length && (a ? a.length + 1 : 0) + words[0].length <= max) a += (a ? ' ' : '') + words.shift()
  if (!a) { a = s.slice(0, max); words.splice(0, words.length, s.slice(max)) }
  let b = words.join(' ')
  if (b.length > max) b = `${b.slice(0, max - 1)}…`
  return b ? [a, b] : [a]
}

const FREE: RouletteState = { canSpin: true, nextAt: null, once: false, last: null }

/** Premio de práctica para la MiniWeb de prueba (/prueba): se decide aquí, sin servidor ni folio real. */
function demoSpin(slices: Slices): RouletteResult {
  const prizes = slices.map((s, i) => ({ s, i })).filter(x => !x.s.empty)
  const pool = Math.random() < 0.6 && prizes.length ? prizes : slices.map((s, i) => ({ s, i }))
  const { s, i } = pool[Math.floor(Math.random() * pool.length)]
  return { index: i, won: !s.empty, prize: s.label, code: s.empty ? null : 'DEMO-7K2', nextAt: null }
}

export function RouletteWheel({ publicId, slices, business, frequency = 'day', onSpin, channel, onChannel, demo = false }: { publicId: string; slices: Slices; title?: string | null; business?: string; frequency?: RouletteFrequency; onSpin?: () => void; channel?: { url: string; message: string } | null; onChannel?: () => void; demo?: boolean }) {
  const [device] = useState(deviceId)
  const [state, setState] = useState<RouletteState | null>(demo ? FREE : null)
  const [angle, setAngle] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState<RouletteResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (demo) return
    rouletteState(publicId, device).then(setState).catch(() => setState(FREE))
  }, [publicId, device, demo])

  const n = slices.length
  const seg = 360 / n
  const spin = async () => {
    if (spinning) return
    setError(null); setSpinning(true); onSpin?.()
    try {
      const r = demo ? demoSpin(slices) : await rouletteSpin(publicId, device)
      // La casilla ganadora queda bajo la flecha de arriba, con 6 vueltas completas antes.
      const target = 360 - (r.index * seg + seg / 2)
      setAngle(a => a - (a % 360) + 360 * 6 + target + (Math.random() - 0.5) * seg * 0.6)
      navigator.vibrate?.(20)
      setTimeout(() => { setResult(r); setSpinning(false); setState(s => s && { ...s, canSpin: false, nextAt: r.nextAt }) ; navigator.vibrate?.(r.won ? [40, 60, 40] : 30) }, 5200)
    } catch (e) {
      setSpinning(false); setError((e as Error).message)
    }
  }

  const r = 140
  const arc = (i: number) => {
    const a0 = ((i * seg - 90) * Math.PI) / 180, a1 = (((i + 1) * seg - 90) * Math.PI) / 180
    return `M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} A${r} ${r} 0 ${seg > 180 ? 1 : 0} 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`
  }
  const blocked = state && !state.canSpin && !result
  const channelBox = channel && (
    <div className="anim-fade-up flex w-full flex-col items-center gap-3 rounded-[22px] bg-gradient-to-br from-emerald-50 to-green-100 p-4 ring-2 ring-[#25D366]/60">
      <p className="text-[16px] font-bold leading-snug text-emerald-950">{channel.message}</p>
      <a href={channel.url} target="_blank" rel="noreferrer" onClick={onChannel}
        className="wa-pulse press flex h-14 w-full max-w-[320px] items-center justify-center gap-2.5 rounded-full bg-[#25D366] text-[17px] font-bold text-white">
        <BrandIcon brand="whatsapp" size={28} />Únete y gana recompensas
      </a>
    </div>
  )
  return (
    <div className="flex flex-col items-center gap-5 pb-2 pt-1 text-center">
      <b className="text-[22px] font-bold tracking-tight">{business ? `¡Gira y Gana con ${business}!` : '¡Gira y Gana!'}</b>
      <div className="relative" style={{ width: 300, height: 300 }}>
        <svg viewBox="-150 -150 300 300" className="size-full drop-shadow-[0_14px_24px_rgba(0,0,0,.25)]">
          <circle r={148} fill="#1f2433" />
          <g style={{ transform: `rotate(${angle}deg)`, transition: spinning ? 'transform 5s cubic-bezier(.12,.68,.08,1)' : 'none' }}>
            {slices.map((s, i) => {
              const mid = i * seg + seg / 2
              return (
                <g key={i}>
                  <path d={arc(i)} fill={s.empty ? '#e5e7eb' : s.color} stroke="#fff" strokeWidth={2} />
                  <text transform={`rotate(${mid}) translate(0 -${r * 0.6}) rotate(${mid > 90 && mid < 270 ? 180 : 0})`} textAnchor="middle" dominantBaseline="middle"
                    fill={s.empty ? '#6b7280' : '#fff'} fontSize={n > 6 ? 11 : 13} fontWeight={700} style={{ fontFamily: 'inherit' }}>
                    {(() => { const l = twoLines(s.label); return l.map((t, k) => <tspan key={k} x={0} dy={k === 0 ? (l.length > 1 ? '-0.55em' : 0) : '1.15em'}>{t}</tspan>) })()}
                  </text>
                </g>
              )
            })}
          </g>
          {Array.from({ length: 16 }, (_, i) => <circle key={i} cx={144 * Math.cos((i * Math.PI) / 8)} cy={144 * Math.sin((i * Math.PI) / 8)} r={3} fill="#fde68a" />)}
          <circle r={22} fill="#fff" stroke="#1f2433" strokeWidth={4} />
        </svg>
        <svg viewBox="0 0 40 44" className="absolute left-1/2 top-[-10px] w-10 -translate-x-1/2 drop-shadow"><path d="M20 42 L4 6 Q20 -4 36 6 Z" fill="#ef4444" stroke="#fff" strokeWidth={3} /></svg>
      </div>

      {result && channel && !result.won && channelBox}
      {result ? (
        result.won ? (
          <div className="anim-fade-up flex w-full flex-col items-center gap-2 rounded-[22px] bg-gradient-to-br from-amber-50 to-pink-50 p-5 ring-1 ring-amber-200">
            <span className="text-3xl">🎉</span>
            <p className="text-[15px] text-[#6b7080]">¡Ganaste!</p>
            <b className="text-[22px] leading-tight">{result.prize}</b>
            <p className="mt-1 text-[13px] text-[#6b7080]">Tu folio para canjearlo en el negocio:</p>
            <b className="rounded-xl bg-white px-4 py-2 font-mono text-[26px] tracking-[0.25em] shadow-sm">{result.code}</b>
            {redeemText(result.redeemFrom, result.expiresAt) && <p className="rounded-xl bg-amber-100 px-3 py-2 text-[14px] font-semibold leading-snug text-amber-900">{redeemText(result.redeemFrom, result.expiresAt)}</p>}
            <p className="text-[12px] text-[#6b7080]">Tómale captura para no perder tu folio.</p>
          </div>
        ) : (
          <div className="anim-fade-up rounded-[22px] bg-[#f3f4f6] p-5"><b className="text-[18px]">¡Casi!</b><p className="mt-1 text-[14px] text-[#6b7080]">{frequency === 'day' ? 'Mañana puedes jugar de nuevo' : frequency === 'once' || !result.nextAt ? 'Gracias por participar' : `Puedes jugar de nuevo el ${when(result.nextAt)}`}</p></div>
        )
      ) : blocked ? (
        <div className="rounded-[22px] bg-[#f3f4f6] p-5 text-[14px] text-[#4b5060]">
          {state!.last?.code ? <>Tu último premio: <b>{state!.last.prize}</b> · folio <b className="font-mono">{state!.last.code}</b><br />{!state!.last.redeemedAt && redeemText(state!.last.redeemFrom, state!.last.expiresAt) && <><b className="text-amber-800">{redeemText(state!.last.redeemFrom, state!.last.expiresAt)}</b><br /></>}</> : null}
          {state!.once ? 'Ya usaste tu giro en este negocio.' : state!.nextAt ? `Tu próximo giro: ${when(state!.nextAt)}.` : 'Vuelve pronto por otra oportunidad.'}
        </div>
      ) : (
        <button type="button" onClick={spin} disabled={spinning || !state}
          className="press h-14 w-full max-w-[300px] cursor-pointer rounded-full bg-gradient-to-r from-pink-500 to-violet-600 text-[18px] font-bold text-white shadow-[0_12px_24px_-10px_rgba(124,58,237,.7)] disabled:opacity-70">
          {spinning ? 'Girando…' : 'Prueba tu Suerte'}
        </button>
      )}
      {result && channel && result.won && channelBox}
      {demo && result && (
        <>
          <p className="text-[13px] text-[#6b7080]">Así lo ven tus clientes: ganan un premio con folio y regresan a tu negocio a canjearlo.</p>
          <button type="button" onClick={() => { setResult(null); setState(s => s && { ...s, canSpin: true }) }} className="press text-[14px] font-semibold text-[#7C3AED] underline-offset-2 hover:underline">Girar otra vez</button>
        </>
      )}
      {error && <p className="text-[13px] font-semibold text-red-600">{error}</p>}
    </div>
  )
}
