import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, ErrorState, Icon, Input, Loading, Sheet, useToast } from '../../components/ui'
import { MySubscription } from '../../components/billing/MySubscription'
import { billingPortal, getSettings, requestDeletion, saveBusiness, saveNotifications, saveProfile, whatsappLink, type AccountSettings } from '../../api/app'
import { closeOtherSessions } from '../../api/auth'
import { legalLink } from '../../config/links'
import { useAuth } from '../../auth/useAuth'

const CARD = 'rounded-[22px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_30px_-20px_rgba(15,23,42,.25)] ring-1 ring-black/[.03]'

function Block({ id, icon, title, sub, children }: { id?: string; icon: string; title: string; sub?: string; children: ReactNode }) {
  return (
    <section id={id} className={`anim-fade-up flex scroll-mt-20 flex-col gap-4 ${CARD}`}>
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary"><Icon name={icon} size={22} /></span>
        <div><h2 className="text-[17px] font-semibold">{title}</h2>{sub && <p className="text-[13px] text-muted">{sub}</p>}</div>
      </div>
      {children}
    </section>
  )
}

function Row({ icon, label, hint, onClick, href, to, danger }: { icon: string; label: string; hint?: string; onClick?: () => void; href?: string; to?: string; danger?: boolean }) {
  const body = <>
    <Icon name={icon} size={20} className={danger ? 'text-danger' : 'text-muted'} />
    <span className="flex-1"><span className={`block text-[15px] font-semibold ${danger ? 'text-danger' : ''}`}>{label}</span>{hint && <span className="block text-[13px] text-muted">{hint}</span>}</span>
    <Icon name={href ? 'open_in_new' : 'chevron_right'} size={18} className="text-subtle" />
  </>
  const cls = 'flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-3 text-left hover:bg-surface'
  if (to) return <Link to={to} className={cls}>{body}</Link>
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls}>{body}</a>
  return <button type="button" onClick={onClick} className={cls}>{body}</button>
}

/** Ajustes de la cuenta del negocio: perfil, negocio, suscripción y pagos, avisos, seguridad, ayuda y cuenta. */
export default function Settings() {
  const toast = useToast()
  const navigate = useNavigate()
  const { profileUpdated, logout } = useAuth()
  const [s, setS] = useState<AccountSettings | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = () => getSettings().then(setS).catch(e => setError((e as Error).message))
  useEffect(() => { void load() }, [])
  // Desde el menú "Suscripción y pagos" (#pagos) baja a esa parte.
  useEffect(() => { if (s && location.hash) document.querySelector(location.hash)?.scrollIntoView({ behavior: 'smooth' }) }, [s])

  // Perfil
  const [p, setP] = useState({ name: '', email: '', phone: '', currentPassword: '' })
  const [biz, setBiz] = useState('')
  useEffect(() => { if (s) { setP({ name: s.profile.name, email: s.profile.email, phone: s.profile.phone ?? '', currentPassword: '' }); setBiz(s.business.name) } }, [s])
  const [busy, setBusy] = useState<string | null>(null)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const fail = (e: unknown) => {
    const err = e as Error & { field?: string }
    if (err.field) setErrs({ [err.field]: err.message }); else toast(err.message)
  }
  const emailChanged = !!s && p.email.trim().toLowerCase() !== s.profile.email
  const saveP = async () => {
    setBusy('profile'); setErrs({})
    try {
      const r = await saveProfile({ name: p.name, email: p.email, phone: p.phone, ...(emailChanged ? { currentPassword: p.currentPassword } : {}) })
      setS(r); profileUpdated({ name: r.profile.name, email: r.profile.email }); toast('Perfil guardado ✓')
    } catch (e) { fail(e) }
    setBusy(null)
  }
  const saveB = async () => { setBusy('biz'); try { setS(await saveBusiness(biz)); toast('Negocio guardado ✓') } catch (e) { fail(e) } setBusy(null) }
  const toggleMarketing = async () => { if (!s) return; try { setS(await saveNotifications(!s.notifications.marketing)) } catch (e) { fail(e) } }
  const portal = async () => { setBusy('portal'); try { window.location.href = (await billingPortal()).url } catch (e) { fail(e); setBusy(null) } }
  const closeAll = async () => { setBusy('sessions'); try { await closeOtherSessions(); toast('Cerramos tu sesión en los demás dispositivos ✓') } catch (e) { fail(e) } setBusy(null) }

  // Eliminar cuenta (solicitud)
  const [del, setDel] = useState(false)
  const [pwd, setPwd] = useState('')
  const askDelete = async () => { setBusy('delete'); setErrs({}); try { setS(await requestDeletion(pwd)); setDel(false); setPwd('') } catch (e) { fail(e) } setBusy(null) }

  if (error) return <ErrorState text={error} onRetry={() => { setError(null); void load() }} />
  if (!s) return <Loading />
  const b = s.billing
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pb-6">
      <div className="anim-fade-up">
        <h1 className="text-[30px] font-semibold leading-none">Ajustes</h1>
        <p className="mt-1.5 text-[15px] text-muted">Tu cuenta, tu negocio y tus pagos.</p>
      </div>

      <Block icon="person" title="Mi perfil" sub="Con este correo entras a ClipCard">
        <Input label="Nombre" value={p.name} maxLength={120} onChange={e => setP({ ...p, name: e.target.value })} />
        <Input label="Correo" type="email" value={p.email} error={errs.email} onChange={e => setP({ ...p, email: e.target.value })} />
        {emailChanged && <Input label="Tu contraseña actual (para cambiar el correo)" type="password" value={p.currentPassword} error={errs.currentPassword} onChange={e => setP({ ...p, currentPassword: e.target.value })} />}
        <Input label="WhatsApp" inputMode="tel" value={p.phone} error={errs.phone} onChange={e => setP({ ...p, phone: e.target.value })} />
        <Button className="self-end" loading={busy === 'profile'} onClick={saveP}>Guardar perfil</Button>
      </Block>

      <Block icon="storefront" title="Mi negocio" sub="Así aparece en tu panel y en tus reportes">
        <Input label="Nombre del negocio" value={biz} maxLength={120} onChange={e => setBiz(e.target.value)} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to="/app/pagina" className="text-[14px] font-semibold text-primary">Editar mi mini web ›</Link>
          <Button loading={busy === 'biz'} disabled={!biz.trim() || biz === s.business.name} onClick={saveB}>Guardar</Button>
        </div>
      </Block>

      <Block id="pagos" icon="credit_card" title="Suscripción y pagos" sub={s.planStatus.label}>
        {!b.hasCard && b.freeUntil && (
          <div className="flex flex-col gap-3 rounded-2xl bg-primary-soft p-4">
            <p className="text-[15px] text-primary">{b.paused ? 'Terminó tu prueba piloto y tus ClipCards están en pausa.' : `Estás en la prueba piloto sin costo: te ${b.daysLeft === 1 ? 'queda 1 día' : `quedan ${b.daysLeft ?? 0} días`}.`}</p>
            {b.paused && <Button onClick={() => navigate(`/app/comprar?plan=${encodeURIComponent(s.billing.subscription?.plan ?? 'Máster')}`)}>Reactivar mis ClipCards</Button>}
          </div>
        )}
        {b.subscription && <MySubscription billing={b} onChange={() => void load()} />}
        {s.canManagePayments && <Row icon="receipt_long" label={busy === 'portal' ? 'Abriendo…' : 'Cambiar tarjeta y ver mis facturas'} hint="Pago seguro con Stripe" onClick={portal} />}
      </Block>

      <Block icon="notifications" title="Avisos">
        <button type="button" role="switch" aria-checked={s.notifications.marketing} onClick={toggleMarketing} className="flex cursor-pointer items-center gap-3 text-left">
          <span className="flex-1"><span className="block text-[15px] font-semibold">Promociones y novedades</span><span className="block text-[13px] text-muted">Te avisamos de ofertas y funciones nuevas por WhatsApp o correo.</span></span>
          <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${s.notifications.marketing ? 'bg-[#34C759]' : 'bg-[#E5E5EA]'}`}>
            <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${s.notifications.marketing ? 'left-[22px]' : 'left-0.5'}`} />
          </span>
        </button>
      </Block>

      <Block icon="shield" title="Seguridad">
        <div className="-mx-2 -my-2 flex flex-col">
          <Row icon="key" label="Contraseña, sesiones y clave de seguridad" to="/app/seguridad" />
          <Row icon="devices" label={busy === 'sessions' ? 'Cerrando…' : 'Cerrar sesión en los demás dispositivos'} onClick={closeAll} />
        </div>
      </Block>

      <Block icon="help" title="Ayuda y legales">
        <div className="-mx-2 -my-2 flex flex-col">
          <Row icon="support_agent" label="Hablar con soporte" hint="WhatsApp 446 105 5529" href={whatsappLink('Hola, necesito ayuda con mi cuenta de ClipCard.')} />
          <Row icon="description" label="Términos y condiciones" href={legalLink('/terminos')} />
          <Row icon="privacy_tip" label="Aviso de privacidad" href={legalLink('/privacidad')} />
        </div>
      </Block>

      <Block icon="manage_accounts" title="Mi cuenta">
        <div className="-mx-2 -my-2 flex flex-col">
          <Row icon="logout" label="Cerrar sesión" onClick={() => { logout(); navigate('/login') }} />
          {s.deletionRequested
            ? <p className="px-2 py-3 text-[14px] text-muted">Pediste eliminar tu cuenta el {new Date(`${s.deletionRequested}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}. Te contactaremos para confirmarlo.</p>
            : <Row icon="delete_forever" label="Eliminar mi cuenta" hint="Te contactamos para confirmarlo" danger onClick={() => setDel(true)} />}
        </div>
      </Block>

      <Sheet open={del} onClose={() => setDel(false)} title="¿Eliminar tu cuenta?">
        <div className="flex flex-col gap-3 pb-2">
          <p className="text-[15px] text-muted">Tus ClipCards dejarán de funcionar y se borrarán tus datos. Para evitar errores, nuestro equipo te contactará para confirmarlo. Si tienes una suscripción, cancélala primero en Suscripción y pagos.</p>
          <Input label="Tu contraseña" type="password" value={pwd} error={errs.password} onChange={e => setPwd(e.target.value)} />
          <Button variant="danger" loading={busy === 'delete'} disabled={!pwd} onClick={askDelete}>Pedir eliminar mi cuenta</Button>
          <button type="button" onClick={() => setDel(false)} className="h-11 cursor-pointer text-[15px] font-semibold text-primary">Mejor no</button>
        </div>
      </Sheet>
    </div>
  )
}
