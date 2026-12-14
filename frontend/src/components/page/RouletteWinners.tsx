import { useState } from 'react'
import { Button, Icon, Input, useToast } from '../ui'
import { useAsync } from '../../hooks/useAsync'
import { myRouletteSpins, redeemRoulette, type RouletteSpinRow } from '../../api/admin'

/** Panel del negocio: cuántos giran, quién ganó qué y entregar un premio con su código. */
export function RouletteWinners({ pageId }: { pageId: number }) {
  const toast = useToast()
  const { data, reload } = useAsync(() => myRouletteSpins(pageId), [pageId])
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const redeem = async (c: string) => {
    setBusy(true)
    try { const r = await redeemRoulette(pageId, c); toast(`Entregado: ${r.prize}`); setCode(''); reload() } catch (e) { toast((e as Error).message) } finally { setBusy(false) }
  }
  const when = (iso: string) => new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  const day = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' })
  const now = new Date()
  const status = (s: RouletteSpinRow) => s.redeemedAt ? 'done' : s.expiresAt && new Date(s.expiresAt) < now ? 'expired' : s.redeemFrom && new Date(s.redeemFrom) > now ? 'soon' : 'ready'
  return (
    <div className="ui-card flex flex-col gap-4 rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center gap-2"><Icon name="casino" className="text-pink-500" /><b className="text-[16px]">Premios de tu ruleta</b></div>
      {data && (
        <div className="grid grid-cols-4 gap-2 text-center">
          {[['Giros', data.total], ['Hoy', data.today], ['Ganadores', data.winners], ['Entregados', data.redeemed]].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-surface py-2"><b className="block text-[18px] tabular-nums">{v}</b><span className="text-[11px] text-muted">{k}</span></div>
          ))}
        </div>
      )}
      {data && (data.hasChannel
        ? <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800"><Icon name="campaign" size={18} /><span><b>{data.channelClicks}</b> {data.channelClicks === 1 ? 'persona abrió' : 'personas abrieron'} tu canal de WhatsApp este mes.</span></p>
        : <p className="rounded-xl bg-surface px-3 py-2 text-[13px] text-muted">Conecta tu canal de WhatsApp en "Recompensas" para invitar a quien gire.</p>)}
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (code.trim()) void redeem(code) }}>
        <Input className="flex-1" placeholder="Folio del cliente, ej. K7Q2XA" value={code} onChange={e => setCode(e.target.value.toUpperCase())} />
        <Button type="submit" loading={busy} icon="redeem">Entregar</Button>
      </form>
      {data && data.spins.length === 0 && <p className="text-sm text-muted">Aún nadie gana. Cuando alguien gane, su premio y su folio aparecen aquí.</p>}
      <div className="flex flex-col">
        {data?.spins.map(s => (
          <div key={s.id} className="flex items-center gap-3 border-t border-line py-2.5 first:border-0">
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{s.prize}</p><p className="text-[12px] text-muted">Folio <span className="font-mono">{s.code}</span> · {when(s.date)}</p>
              {s.redeemFrom && s.expiresAt && <p className="text-[12px] text-muted">Vale {day(s.redeemFrom) === day(s.expiresAt) ? day(s.redeemFrom) : `${day(s.redeemFrom)} – ${day(s.expiresAt)}`}</p>}</div>
            {status(s) === 'done' ? <span className="text-[12px] font-semibold text-emerald-600">Entregado</span>
              : status(s) === 'expired' ? <span className="text-[12px] font-semibold text-red-500">Vencido</span>
              : status(s) === 'soon' ? <span className="text-[12px] font-semibold text-amber-600">Pendiente</span>
              : <button type="button" onClick={() => s.code && redeem(s.code)} className="cursor-pointer text-[13px] font-semibold text-primary">Entregar</button>}
          </div>
        ))}
      </div>
    </div>
  )
}
