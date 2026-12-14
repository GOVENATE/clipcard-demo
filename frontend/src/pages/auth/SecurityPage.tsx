import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/ui'
import { SecurityCard } from '../../components/security/SecurityCard'

/** Seguridad de la cuenta para negocios (dentro de su panel) y vendedores (pantalla propia). */
export default function SecurityPage({ standalone = false }: { standalone?: boolean }) {
  const navigate = useNavigate()
  const body = (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">Seguridad</h1>
        <p className="text-[14px] text-muted">Revisa dónde tienes tu sesión abierta y cierra las que no reconozcas.</p>
      </div>
      <SecurityCard />
    </div>
  )
  if (!standalone) return body
  return (
    <div className="theme-apple min-h-svh bg-surface px-4 py-4" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif' }}>
      <button type="button" onClick={() => navigate(-1)} className="press mb-3 flex min-h-10 cursor-pointer items-center gap-1 rounded-full text-[15px] font-semibold text-primary"><Icon name="arrow_back_ios_new" size={18} />Volver</button>
      {body}
    </div>
  )
}
