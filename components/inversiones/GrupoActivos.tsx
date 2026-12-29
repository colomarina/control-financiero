'use client'

import { useState, type ReactNode } from 'react'
import { Icono } from '@/components/Icono'
import { useEsDesktop } from '@/components/useEsDesktop'
import { cn } from '@/lib/utils'

/**
 * Un grupo que se abre para ver sus activos: cerrado en el celular y abierto
 * en desktop. Hasta que se lo toca lo decide el CSS, así no salta al hidratar;
 * por eso no es un `<details>`, que solo sabe arrancar de una manera.
 */
export function GrupoActivos({ encabezado, children }: { encabezado: ReactNode; children: ReactNode }) {
  const esDesktop = useEsDesktop()
  const [tocado, setTocado] = useState<boolean | null>(null)
  const abierto = tocado ?? esDesktop

  return (
    <div className="border-surface-container-high border-t first:border-t-0">
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => setTocado(!abierto)}
        className="gap-space-sm py-space-md focus-visible:ring-primary active:bg-surface-container-high flex w-full items-center rounded-lg text-left outline-none focus-visible:ring-2"
      >
        {encabezado}
        <Icono
          nombre="expand_more"
          className={cn(
            'text-on-surface-variant shrink-0 text-[20px]',
            tocado === null ? 'lg:rotate-180' : tocado && 'rotate-180',
          )}
        />
      </button>
      <div className={cn('lg:pl-space-md', tocado === null ? 'hidden lg:block' : !tocado && 'hidden')}>
        {children}
      </div>
    </div>
  )
}
