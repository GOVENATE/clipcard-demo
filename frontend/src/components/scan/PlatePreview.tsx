import { Button, qrPngBlob, qrSvg, saveBlob } from '../ui'

const STYLE = { mono: true, center: 'WIFI' }

/** La placa tal cual (5 × 6 cm): QR con el link de la placa, WIFI al centro, "Clip" y su ID abajo. */
export function PlatePreview({ id, qr, download = true }: { id: string; qr: string; download?: boolean }) {
  const canShare = typeof navigator !== 'undefined' && !!navigator.share
  const src = `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg(qr, STYLE))}`
  return (
    <div className="flex flex-col gap-3">
      <div className="mx-auto flex aspect-[5/6] w-full max-w-[280px] flex-col rounded-2xl bg-white p-[3%] shadow-[0_10px_40px_-12px_rgba(0,0,0,.35)] ring-1 ring-black/10">
        <img src={src} alt={`Placa ${id}`} className="w-full" />
        <div className="mt-auto flex items-center justify-between px-[4%] pb-[3%] text-[clamp(16px,6vw,24px)] font-bold text-black" style={{ fontFamily: 'Inter, "Helvetica Neue", Arial, sans-serif' }}>
          <span>Clip</span><span>{id}</span>
        </div>
      </div>
      {download && <div className={`grid gap-2 ${canShare ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <Button variant="secondary" icon="download" onClick={async () => saveBlob(await qrPngBlob(qr, 1200, STYLE), `placa-${id}.png`)}>Descargar</Button>
        {canShare && <Button icon="share" onClick={async () => {
          const file = new File([await qrPngBlob(qr, 1200, STYLE)], `placa-${id}.png`, { type: 'image/png' })
          // Si el celular no comparte archivos, se descarga.
          if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `Placa WiFi ${id}` }).catch(() => {})
          else saveBlob(file, file.name)
        }}>Compartir</Button>}
      </div>}
    </div>
  )
}
