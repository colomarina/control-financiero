import Link from 'next/link'
import { NavLateral } from '@/components/NavLateral'
import { NavMobile } from '@/components/NavMobile'
import { MenuEncabezado } from '@/components/MenuEncabezado'
import { LinkConEstado } from '@/components/LinkConEstado'
import { Icono } from '@/components/Icono'

/**
 * Layout de la app logueada.
 *
 * Header fijo arriba y bottom-nav fija abajo, las dos con backdrop-blur y
 * respetando las safe areas. El contenido va en una columna `max-w-md`
 * centrada, con padding suficiente para no quedar tapado por ninguna de las dos.
 *
 * Desde `lg` (1024 px) la barra lateral reemplaza al header, la bottom-nav y el
 * FAB. Lo decide el CSS y no el server: así no hay salto al cargar y responde
 * al achicar la ventana.
 *
 * Una pantalla que marca `data-tarea` tiene su propio botón principal fijo
 * abajo (`/presupuesto/cerrar`): ahí la bottom-nav y el FAB se esconden.
 */
export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="group/app flex min-h-dvh flex-col lg:pl-56">
      <NavLateral />

      <header className="border-outline-variant bg-surface/80 pt-safe fixed inset-x-0 top-0 z-40 border-b backdrop-blur-xl lg:hidden">
        <div className="px-margin-mobile gap-space-sm mx-auto flex h-14 max-w-md items-center">
          <Link href="/" className="gap-space-sm flex min-w-0 items-center">
            <span className="bg-primary/15 text-primary grid size-8 shrink-0 place-items-center rounded-full">
              <Icono nombre="savings" className="text-[18px]" />
            </span>
            <span className="text-headline-sm truncate">Control Financiero</span>
          </Link>

          {/* Lo que se usa poco (config, cerrar sesión) va en el menú; lo de
              todos los días, en la bottom-nav. */}
          <div className="ml-auto shrink-0">
            <MenuEncabezado />
          </div>
        </div>
      </header>

      {/* pt-20 despeja el header; pb-32 despeja la nav y el FAB. En desktop,
          la pantalla que marca `data-ancho="completo"` usa todo el ancho. */}
      <main className="px-margin-mobile mx-auto w-full max-w-md flex-1 pt-20 pb-32 lg:has-data-[ancho=completo]:px-margin lg:py-8 lg:has-data-[ancho=completo]:max-w-[90rem]">
        {children}
      </main>

      {/* FAB: la acción principal de la app, al alcance del pulgar.
          Es el único link de la pantalla que no tiene a dónde teñirse —ya es
          verde— así que el aviso de "voy en camino" es cambiar el + por un
          spinner. */}
      <div className="group-has-[[data-tarea]]/app:hidden">
        <LinkConEstado
          href="/cargar"
          aria-label="Cargar gasto"
          className="bg-primary-container text-on-primary mb-safe fixed bottom-3 left-1/2 z-50 grid size-14 -translate-x-1/2 place-items-center rounded-full shadow-[0_6px_20px_rgba(16,185,129,0.45)] transition-transform active:scale-95 lg:hidden"
          pendiente={<Icono nombre="progress_activity" className="animate-spin text-[28px]" />}
        >
          <Icono nombre="add" className="text-[28px]" />
        </LinkConEstado>

        <NavMobile />
      </div>
    </div>
  )
}
