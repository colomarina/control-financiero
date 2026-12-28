'use client'

import Link, { useLinkStatus } from 'next/link'
import { usePathname } from 'next/navigation'
import { BotonSalir } from '@/components/BotonSalir'
import { Icono } from '@/components/Icono'
import { LinkConEstado } from '@/components/LinkConEstado'
import { NAV_LATERAL, NAV_LATERAL_PIE, type Seccion } from '@/components/secciones'
import { cn } from '@/lib/utils'

const foco = 'outline-none focus-visible:ring-2 focus-visible:ring-primary'

const claseItem =
  'px-space-md gap-space-md text-body-md flex min-h-11 w-full items-center rounded-lg transition-colors'

/**
 * El contenido de un ítem. Va aparte porque `useLinkStatus` solo funciona
 * adentro de un `<Link>`: es el mismo acuse que la bottom-nav y el menú.
 */
function ContenidoItem({ etiqueta, icono, activo }: Omit<Seccion, 'href'> & { activo: boolean }) {
  const { pending } = useLinkStatus()
  return (
    <span
      className={cn(
        claseItem,
        activo
          ? 'bg-surface-container-high text-primary font-medium'
          : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface',
        pending && 'text-primary',
      )}
    >
      <Icono
        nombre={pending ? 'progress_activity' : icono}
        relleno={activo}
        className={cn('text-[20px]', pending && 'animate-spin')}
      />
      {etiqueta}
    </span>
  )
}

function Item({ seccion, activo }: { seccion: Seccion; activo: boolean }) {
  return (
    <li>
      <Link
        href={seccion.href}
        aria-current={activo ? 'page' : undefined}
        className={cn('block rounded-lg', foco)}
      >
        <ContenidoItem etiqueta={seccion.etiqueta} icono={seccion.icono} activo={activo} />
      </Link>
    </li>
  )
}

/**
 * La navegación de desktop: reemplaza al encabezado, la bottom-nav y el FAB,
 * que el layout oculta desde `lg`. Acá entran todas las secciones, así que no
 * hace falta el menú desplegable.
 */
export function NavLateral() {
  const pathname = usePathname()

  return (
    <aside className="bg-surface-container-low p-space-md gap-space-lg fixed inset-y-0 left-0 z-40 hidden w-56 flex-col overflow-y-auto lg:flex">
      <Link href="/" className={cn('gap-space-sm flex items-center rounded-lg', foco)}>
        <span className="bg-primary/15 text-primary grid size-8 shrink-0 place-items-center rounded-full">
          <Icono nombre="savings" className="text-[18px]" />
        </span>
        <span className="text-headline-sm truncate">Control Financiero</span>
      </Link>

      <LinkConEstado
        href="/cargar"
        className={cn(
          'bg-primary text-on-primary text-body-md flex h-11 shrink-0 items-center justify-center rounded-lg font-medium',
          'transition-transform active:scale-95',
          foco,
          'focus-visible:ring-offset-surface-container-low focus-visible:ring-offset-2',
        )}
        pendiente={
          <span className="gap-space-sm flex items-center">
            <Icono nombre="progress_activity" className="animate-spin text-[20px]" />
            Cargar gasto
          </span>
        }
      >
        <span className="gap-space-sm flex items-center">
          <Icono nombre="add" className="text-[20px]" />
          Cargar gasto
        </span>
      </LinkConEstado>

      <nav aria-label="Secciones" className="flex flex-1 flex-col justify-between">
        <ul className="gap-space-xs flex flex-col">
          {NAV_LATERAL.map((s) => (
            <Item key={s.href} seccion={s} activo={pathname === s.href} />
          ))}
        </ul>

        <div className="gap-space-xs pt-space-lg flex flex-col">
          <ul className="gap-space-xs flex flex-col">
            {NAV_LATERAL_PIE.map((s) => (
              <Item key={s.href} seccion={s} activo={pathname === s.href} />
            ))}
          </ul>
          <BotonSalir
            className={cn(
              claseItem,
              foco,
              'text-on-surface-variant hover:bg-surface-container hover:text-on-surface',
            )}
          />
        </div>
      </nav>
    </aside>
  )
}
