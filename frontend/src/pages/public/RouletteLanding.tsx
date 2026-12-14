import { useState } from 'react'
import { BrandIcon } from '../../components/ui'
import { track } from '../../api/admin'
import { fileUrl } from '../../api/client'
import { RouletteWheel } from '../../components/page/RouletteWheel'
import type { PublicPage } from '../../api/types'
import MiniPage from './MiniPage'

/** Miniweb de la placa "Juega y Gana!": solo la ruleta del negocio, sin el resto de la mini página. */
export default function RouletteLanding({ publicId, page }: { publicId: string; page: PublicPage }) {
  const [full, setFull] = useState(false)
  if (full) return <MiniPage publicId={publicId} page={page} />
  const test = new URLSearchParams(window.location.search).get('src') === 'prueba'
  const photo = fileUrl(page.photo)
  return (
    <main className="min-h-dvh bg-gradient-to-b from-[#1b1440] via-[#2a1d6b] to-[#0f0b26] px-4 pb-10 pt-8 text-white">
      <div className="mx-auto flex max-w-md flex-col items-center text-center">
        {photo
          ? <img src={photo} alt={page.name} className={`size-20 rounded-full bg-white ring-4 ring-white/80 ${page.photoFit === 'contain' ? 'object-contain p-1.5' : 'object-cover'}`} />
          : <BrandIcon brand="roulette" size={64} />}
        <p className="mt-3 text-[14px] font-medium text-white/70">{page.name}</p>
        <h1 className="mt-1 font-serif text-[34px] font-bold leading-tight tracking-tight">Juega y Gana!</h1>
        {page.roulette ? (
          <div className="mt-5 w-full rounded-3xl bg-white p-4 text-[#1c1c1e] shadow-2xl">
            <RouletteWheel publicId={publicId} slices={page.roulette.slices} title={page.roulette.title} business={page.name} frequency={page.roulette.frequency}
              onSpin={() => track(publicId, 'roulette_spin', test)}
              channel={page.channel?.afterSpin ? page.channel : null} onChannel={() => track(publicId, 'whatsapp_channel', test)} />
          </div>
        ) : (
          <div className="mt-6 w-full rounded-3xl bg-white/10 p-6">
            <p className="text-lg font-semibold">¡Muy pronto!</p>
            <p className="mt-1 text-[14px] text-white/75">La ruleta de premios de {page.name} todavía no está lista. Vuelve a escanear en unos días.</p>
          </div>
        )}
        <button type="button" onClick={() => setFull(true)} className="mt-6 text-[14px] font-semibold text-white/80 underline underline-offset-4">Ver más de {page.name}</button>
      </div>
    </main>
  )
}
