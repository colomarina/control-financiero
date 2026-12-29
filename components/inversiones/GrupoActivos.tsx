import type { ReactNode } from 'react'
import { Icono } from '@/components/Icono'

/**
 * Un grupo de activos, que se puede cerrar. Arranca abierto también en el
 * celular: lo que más se mira es cuánto hay de cada uno.
 */
export function GrupoActivos({ encabezado, children }: { encabezado: ReactNode; children: ReactNode }) {
  return (
    <details open className="group/grupo border-surface-container-high border-t first:border-t-0">
      <summary className="gap-space-sm py-space-md focus-visible:ring-primary active:bg-surface-container-high flex cursor-pointer list-none items-center rounded-lg outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
        {encabezado}
        <Icono
          nombre="expand_more"
          className="text-on-surface-variant shrink-0 text-[20px] group-open/grupo:rotate-180"
        />
      </summary>
      <div className="lg:pl-space-md">{children}</div>
    </details>
  )
}
