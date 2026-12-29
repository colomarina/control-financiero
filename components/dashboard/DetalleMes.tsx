'use client'

import { useState, type ReactNode } from 'react'
import type { FilaCategoria } from '@/lib/core/categorias'
import { SIN_FILTROS, type Filtros } from '@/lib/core/filtros'
import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import { BloqueMovimientos } from '@/components/dashboard/BloqueMovimientos'
import { CategoriasMes } from '@/components/dashboard/CategoriasMes'

/**
 * Las filas de abajo del dashboard. Es un solo client component porque las
 * categorías y los movimientos comparten el filtro; la evolución y las cards
 * del costado entran armadas desde el server.
 */
export function DetalleMes({
  movimientos,
  categorias,
  evolucion,
  costado,
}: {
  movimientos: MovimientoDetalle[]
  categorias: FilaCategoria[]
  evolucion?: ReactNode
  costado: ReactNode
}) {
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS)

  return (
    <>
      <div className={evolucion ? 'gap-space-md grid grid-cols-2' : 'grid'}>
        <CategoriasMes
          filas={categorias}
          elegida={filtros.categoria}
          onElegir={(categoria) => setFiltros({ ...filtros, categoria })}
        />
        {evolucion}
      </div>

      <div className="gap-space-md grid items-start xl:grid-cols-[minmax(0,1fr)_22rem]">
        <BloqueMovimientos movimientos={movimientos} filtros={filtros} onFiltros={setFiltros} />

        <div className="gap-space-md grid auto-cols-fr grid-flow-col items-start xl:flex xl:flex-col xl:items-stretch">
          {costado}
        </div>
      </div>
    </>
  )
}
