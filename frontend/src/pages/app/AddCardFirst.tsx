import { Link } from 'react-router-dom'
import { Icon } from '../../components/ui'

/** Cuenta nueva sin tarjetas: antes de editar o ver nada, que agregue su ClipCard con el ID y la clave. */
export function AddCardFirst({ text, title = 'Primero agrega tu ClipCard', icon = 'credit_card' }: { text: string; title?: string; icon?: string }) {
  return (
    <div className="anim-fade-up flex flex-col items-center gap-3 rounded-2xl bg-white p-6 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary"><Icon name={icon} size={30} /></span>
      <p className="text-[17px] font-semibold">{title}</p>
      <p className="max-w-sm text-sm text-muted">{text}</p>
      <Link to="/app/programar" className="ui-btn inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 text-[15px] font-semibold text-white"><Icon name="add" size={20} />Agregar mi ClipCard</Link>
    </div>
  )
}
