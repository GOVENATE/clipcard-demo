// Logo de ClipCard. `dark` = para fondos oscuros (versión blanca).
export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <div className="flex items-center">
      <img src={dark ? '/logo-horizontal-white.png' : '/logo-horizontal.png'} alt="ClipCard" className={`h-9 w-auto shrink-0 ${dark ? "" : "drop-shadow-[0_1px_2px_rgba(10,15,26,.35)]"}`} />
    </div>
  )
}
