'use client'

import { useMemo, useState } from 'react'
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
import type { Mes } from '@/lib/core/fechas'
import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import { FiltrosMovimientos } from '@/components/FiltrosMovimientos'
import { Monto, botonSecundario } from '@/components/ds'
import { Bloque } from '@/components/dashboard/Bloque'
import { TablaMovimientos } from '@/components/dashboard/TablaMovimientos'

/**
 * Los movimientos en desktop: los filtros en una fila y la tabla debajo. Es uno
 * solo para Este mes y el Historial; con `meses` se suma ese filtro y la tabla
 * muestra la fecha entera en vez del día.
 *
 * El filtro lo tiene el de afuera porque en Este mes lo comparte con las
 * categorías.
 */
export function BloqueMovimientos({
  movimientos,
  filtros,
  onFiltros,
  meses,
  iniciales = 10,
}: {
  movimientos: MovimientoDetalle[]
  filtros: Filtros
  onFiltros: (filtros: Filtros) => void
  /** Los meses con datos, del más nuevo al más viejo. */
  meses?: Mes[]
  /** Cuántos se ven sin pedir más. Con un filtro puesto se ven todos. */
  iniciales?: number
}) {
  const [todos, setTodos] = useState(false)

  const presentes = useMemo(() => categoriasDe(movimientos), [movimientos])
  const tarjetas = useMemo(() => tarjetasDe(movimientos), [movimientos])
  const filtrados = useMemo(
    () => filtrarMovimientos(movimientos, criteriosDe(filtros)),
    [movimientos, filtros],
  )
  const filtrando = hayFiltro(filtros)
  const visibles = filtrando || todos ? filtrados : filtrados.slice(0, iniciales)

  return (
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
        onCambio={onFiltros}
        categorias={presentes}
        tarjetas={tarjetas}
        meses={meses}
        enFila
      />
      {visibles.length === 0 ? (
        <p className="text-body-md text-on-surface-variant py-space-lg text-center">
          {movimientos.length === 0
            ? 'Todavía no cargaste nada este mes.'
            : 'No hay movimientos que cumplan con eso.'}
        </p>
      ) : (
        <TablaMovimientos movimientos={visibles} conFecha={meses !== undefined} />
      )}
      {!filtrando && movimientos.length > iniciales && (
        <button type="button" onClick={() => setTodos(!todos)} className={botonSecundario}>
          {todos ? 'Ver menos' : `Ver los ${movimientos.length}`}
        </button>
      )}
    </Bloque>
  )
}

/** El del Historial, que no comparte el filtro con nadie. */
export function MovimientosHistorial({
  movimientos,
  meses,
}: {
  movimientos: MovimientoDetalle[]
  meses: Mes[]
}) {
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS)
  return (
    <BloqueMovimientos
      movimientos={movimientos}
      filtros={filtros}
      onFiltros={setFiltros}
      meses={meses}
      iniciales={25}
    />
  )
}
