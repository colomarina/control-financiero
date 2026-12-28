'use client'

import { useMemo, useState, type ReactNode } from 'react'
import type { FilaCategoria } from '@/lib/core/categorias'
import {
  SIN_FILTROS,
  categoriasDe,
  criteriosDe,
  filtrarMovimientos,
  hayFiltro,
  tarjetasDe,
  totalDe,
  type Filtros,
} from '@/lib/core/filtros'
import { formatoARS } from '@/lib/core/dinero'
import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import { FiltrosMovimientos } from '@/components/FiltrosMovimientos'
import { Monto, botonSecundario } from '@/components/ds'
import { Bloque } from '@/components/dashboard/Bloque'
import { CategoriasMes } from '@/components/dashboard/CategoriasMes'
import { TablaMovimientos } from '@/components/dashboard/TablaMovimientos'

/** Cuántos se ven sin pedir más. Con un filtro puesto se ven todos. */
const VISIBLES = 10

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
  const [todos, setTodos] = useState(false)

  const presentes = useMemo(() => categoriasDe(movimientos), [movimientos])
  const tarjetas = useMemo(() => tarjetasDe(movimientos), [movimientos])
  const filtrados = useMemo(
    () => filtrarMovimientos(movimientos, criteriosDe(filtros)),
    [movimientos, filtros],
  )
  const filtrando = hayFiltro(filtros)
  const visibles = filtrando || todos ? filtrados : filtrados.slice(0, VISIBLES)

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
        <Bloque
          titulo="Movimientos"
          extra={
            <p
              aria-live="polite"
              className="text-body-sm text-on-surface-variant gap-space-sm flex items-baseline tabular-nums"
            >
              {filtrando ? `${filtrados.length} de ${movimientos.length}` : movimientos.length}
              {filtrando && filtrados.length > 0 && <Monto>{formatoARS(totalDe(filtrados))}</Monto>}
            </p>
          }
        >
          <FiltrosMovimientos
            valor={filtros}
            onCambio={setFiltros}
            categorias={presentes}
            tarjetas={tarjetas}
            enFila
          />
          {visibles.length === 0 ? (
            <p className="text-body-md text-on-surface-variant py-space-lg text-center">
              {movimientos.length === 0
                ? 'Todavía no cargaste nada este mes.'
                : 'No hay movimientos que cumplan con eso.'}
            </p>
          ) : (
            <TablaMovimientos movimientos={visibles} />
          )}
          {!filtrando && movimientos.length > VISIBLES && (
            <button type="button" onClick={() => setTodos(!todos)} className={botonSecundario}>
              {todos ? 'Ver menos' : `Ver los ${movimientos.length}`}
            </button>
          )}
        </Bloque>

        <div className="gap-space-md grid auto-cols-fr grid-flow-col items-start xl:flex xl:flex-col xl:items-stretch">
          {costado}
        </div>
      </div>
    </>
  )
}
