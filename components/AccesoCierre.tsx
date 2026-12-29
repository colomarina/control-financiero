import { Icono } from '@/components/Icono'
import { LinkConEstado } from '@/components/LinkConEstado'
import { cn } from '@/lib/utils'

/**
 * La entrada a la pantalla de cierre. Son dos con la misma forma: "Cerrar
 * diciembre" en Presupuesto y "Ya lo gasté" adentro de una línea.
 *
 * Va en neutro y no en ámbar: que quede plata sin gastar no es una alerta.
 */
export function AccesoCierre({
  href,
  icono,
  titulo,
  detalle,
  enCard = false,
}: {
  href: string
  icono: string
  titulo: string
  detalle: string
  /** Adentro de una card: un nivel más de superficie, para despegarse. */
  enCard?: boolean
}) {
  const contenido = (derecha: string, girando = false) => (
    <>
      <span className="bg-secondary-container/40 text-on-secondary-container grid size-9 shrink-0 place-items-center rounded-full">
        <Icono nombre={icono} className="text-[20px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-body-md text-on-surface block">{titulo}</span>
        <span className="text-body-sm text-on-surface-variant block tabular-nums">{detalle}</span>
      </span>
      <Icono
        nombre={derecha}
        className={cn('text-on-surface-variant shrink-0 text-[20px]', girando && 'animate-spin')}
      />
    </>
  )

  return (
    <LinkConEstado
      href={href}
      className={cn(
        'gap-space-sm flex items-center transition-colors',
        enCard
          ? 'bg-surface-container-high hover:bg-surface-container-highest active:bg-surface-container-highest p-space-sm rounded-lg'
          : 'bg-surface-container hover:bg-surface-container-high active:bg-surface-container-high px-space-md rounded-xl py-3 shadow-md',
      )}
      pendiente={contenido('progress_activity', true)}
    >
      {contenido('chevron_right')}
    </LinkConEstado>
  )
}
