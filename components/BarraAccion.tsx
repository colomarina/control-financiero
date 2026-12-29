import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * El botón principal de una pantalla de tarea (`data-tarea`). En el celular va
 * fijo abajo, en el lugar de la bottom-nav: así guardar está siempre a la vista
 * y no al final del scroll.
 *
 * Desde `lg` queda en el flujo, o con `pegada` acompaña el borde de abajo de la
 * ventana mientras el formulario no entre entero.
 */
export function BarraAccion({
  pegada = false,
  children,
}: {
  pegada?: boolean
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'border-surface-container-high bg-surface-container-low pb-safe fixed inset-x-0 bottom-0 z-40 border-t',
        pegada ? 'lg:bg-surface lg:sticky lg:border-0' : 'lg:static lg:border-0 lg:bg-transparent',
      )}
    >
      <div
        className={cn(
          'px-margin-mobile mx-auto max-w-md py-3 lg:max-w-none',
          pegada ? 'lg:px-0' : 'lg:p-0',
        )}
      >
        {children}
      </div>
    </div>
  )
}
