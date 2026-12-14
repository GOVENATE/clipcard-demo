import { Checkbox } from '../ui'
import { legalLink } from '../../config/links'


const A = ({ path, children }: { path: Parameters<typeof legalLink>[0]; children: string }) => (
  <a href={legalLink(path)} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline" onClick={e => e.stopPropagation()}>{children}</a>
)

/** Aceptación obligatoria de Términos + Aviso de Privacidad y consentimiento opcional para promociones. */
export function LegalConsent({ terms, onTerms, marketing, onMarketing, error }: {
  terms: boolean; onTerms: (v: boolean) => void; marketing: boolean; onMarketing: (v: boolean) => void; error?: string
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <Checkbox checked={terms} onChange={onTerms}>
        <span>Acepto los <A path="/terminos">Términos y Condiciones</A> y el <A path="/privacidad">Aviso de Privacidad</A></span>
      </Checkbox>
      {error && <p className="text-xs font-semibold text-danger">{error}</p>}
      <Checkbox checked={marketing} onChange={onMarketing}>
        <span>Quiero recibir novedades y promociones (opcional)</span>
      </Checkbox>
    </div>
  )
}
