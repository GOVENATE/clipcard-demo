import { useSearchParams } from 'react-router-dom'
import { AddCardFirst } from './AddCardFirst'
import { ErrorState, Icon, Loading } from '../../components/ui'
import { useAsync } from '../../hooks/useAsync'
import { myFeedback, opinions, refreshGoogleReviews, type MyPlace } from '../../api/app'
import { fileUrl } from '../../api/client'
import { Opinions } from '../../components/reviews/Opinions'

const PLACE_KEY = 'clip-opiniones-lugar'

/** Foto o inicial del negocio. */
function PlaceAvatar({ p, size = 44 }: { p: MyPlace; size?: number }) {
  const src = fileUrl(p.photo)
  return src
    ? <img src={src} alt="" className="shrink-0 rounded-2xl bg-white object-contain ring-1 ring-line" style={{ width: size, height: size }} />
    : <span className="grid shrink-0 place-items-center rounded-2xl bg-primary-soft font-bold text-primary" style={{ width: size, height: size, fontSize: size * 0.42 }}>{p.name[0]?.toUpperCase()}</span>
}

/**
 * Opiniones de un negocio a la vez. Con un solo negocio no hay selector; con varios (sucursales),
 * se elige el lugar y toda la sección cambia a ese lugar. El lugar elegido se recuerda (URL y este navegador).
 */
function PlacesOpinions({ places }: { places: MyPlace[] }) {
  const [params, setParams] = useSearchParams()
  const saved = (() => { try { return Number(localStorage.getItem(PLACE_KEY)) } catch { return 0 } })()
  const wanted = Number(params.get('lugar')) || saved
  const place = places.find(p => p.id === wanted) ?? places[0]!
  const pick = (id: number) => {
    try { localStorage.setItem(PLACE_KEY, String(id)) } catch { /* sin almacenamiento */ }
    setParams(prev => { const n = new URLSearchParams(prev); n.set('lugar', String(id)); return n }, { replace: true })
  }

  return (
    <div className="flex flex-col gap-4">
      {places.length > 1 ? (
        <div className="flex gap-1 overflow-x-auto rounded-[20px] bg-white p-1.5 ring-1 ring-line [scrollbar-width:none]" role="tablist" aria-label="Tus lugares">
          {places.map(p => {
            const on = p.id === place.id
            return (
              <button key={p.id} type="button" role="tab" aria-selected={on} onClick={() => pick(p.id)}
                className={`press relative flex min-w-0 max-w-[230px] shrink-0 cursor-pointer items-center gap-2.5 rounded-[14px] py-2 pl-2 pr-3.5 text-left transition-colors ${on ? 'bg-primary-soft' : 'hover:bg-surface'}`}>
                <PlaceAvatar p={p} size={36} />
                <span className="min-w-0">
                  <b className={`block truncate text-[14px] leading-tight ${on ? 'text-primary' : 'text-ink'}`}>{p.name}</b>
                  <span className="flex items-center gap-1 truncate text-[12px] text-muted">
                    {p.rating != null && <><Icon name="star" size={12} fill className="text-amber-400" /><span className="font-semibold text-ink">{p.rating.toFixed(1)}</span><span>·</span></>}
                    <span className="truncate">{p.address?.split(',').pop()?.trim() ?? (p.googleConnected ? 'Google' : 'Sin Google')}</span>
                  </span>
                </span>
                {p.recovered > 0 && <span className="absolute right-1.5 top-1.5 grid size-[18px] place-items-center rounded-full bg-amber-400 text-[10px] font-bold text-white" title="Opiniones malas recuperadas">{p.recovered}</span>}
              </button>
            )
          })}
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl bg-white p-3">
          <PlaceAvatar p={place} size={48} />
          <div className="min-w-0">
            <b className="block truncate text-[16px]">{place.name}</b>
            <span className="flex items-center gap-1 truncate text-[13px] text-muted"><Icon name="location_on" size={15} />{place.address ?? (place.googleConnected ? 'Conectado a Google' : 'Conecta tu negocio de Google en Mi página')}</span>
          </div>
        </div>
      )}
      <Opinions key={place.id} pageId={place.id} load={opinions} refresh={refreshGoogleReviews} />
    </div>
  )
}

export default function Feedback() {
  const { data, error, loading, reload } = useAsync(myFeedback)
  if (loading && !data) return <Loading />
  if (error || !data) return <ErrorState text={error ?? undefined} onRetry={reload} />
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight">Opiniones</h1>
        <p className="text-sm text-muted">Tus reseñas de Google y lo que tu ClipCard recuperó en privado, en un solo lugar.</p>
      </div>
      {!data.pages.length ? (
        <AddCardFirst icon="reviews" title="Aquí verás tus opiniones" text="Agrega tu ClipCard con el ID y la clave que te mandamos y aquí verás tus reseñas de Google y lo que tus clientes te dejan en privado." />
      ) : <PlacesOpinions places={data.pages} />}
    </div>
  )
}
