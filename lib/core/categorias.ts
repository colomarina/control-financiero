import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import { esCuota } from './cuotas'
import { porcentaje, sumar } from './dinero'
import { diaDe, diasDelMes, mesesAnteriores, type Mes } from './fechas'
import { gastoPorCategoria, movimientosDelMes } from './gastos'

/** Cuántas categorías se muestran con nombre; el resto se junta en una fila. */
export const MAX_CATEGORIAS = 7

export interface FilaCategoria {
  categoria: string
  /** La fila que junta todo lo que no entró. No es una categoría de verdad. */
  esResto: boolean
  total: number
  /** Lo que solés llevar a esta altura del mes. `null` sin histórico. */
  promedio: number | null
  /** Cuánto se aparta del promedio, en %. `null` si no hay con qué comparar. */
  diferenciaPct: number | null
}

/**
 * Las categorías del mes contra lo habitual **a esta altura**: comparar 18
 * días contra un mes entero diría siempre que se gasta de menos.
 *
 * - Los meses anteriores se cortan en el mismo número de día que hoy. El
 *   último día del mes se comparan enteros: si no, el 28 de febrero dejaría
 *   afuera los días 29 a 31 de los otros.
 * - Las cuotas cuentan enteras siempre. La del mes actual ya pesa desde el día
 *   1; recortarla solo en los anteriores haría parecer que se gasta de más.
 * - Un mes con datos pero sin esa categoría cuenta como cero.
 *
 * Recibe movimientos **y** cuotas: la suma de las filas es la de los dos topes.
 */
export function categoriasDelMes(args: {
  movs: MovimientoDetalle[]
  mes: Mes
  diaActual: number
  mesesHistorico: number
}): FilaCategoria[] {
  const { movs, mes, diaActual, mesesHistorico } = args
  const mesEntero = diaActual >= diasDelMes(mes)

  const anteriores = mesesAnteriores(mes, mesesHistorico).filter(
    (m) => movimientosDelMes(movs, m).length > 0,
  )
  const aEstaAltura = movs.filter(
    (m) => mesEntero || esCuota(m) || diaDe(m.fecha) <= diaActual,
  )

  const suma = new Map<string, number>()
  for (const m of anteriores) {
    for (const [categoria, total] of gastoPorCategoria(aEstaAltura, m)) {
      suma.set(categoria, (suma.get(categoria) ?? 0) + total)
    }
  }

  const fila = (categoria: string, total: number, acumulado: number, esResto = false) => {
    const promedio = anteriores.length > 0 ? Math.round(acumulado / anteriores.length) : null
    return {
      categoria,
      esResto,
      total,
      promedio,
      diferenciaPct: promedio ? porcentaje(total - promedio, promedio) : null,
    }
  }

  const delMes = [...gastoPorCategoria(movs, mes)]
  const conNombre = delMes.slice(0, MAX_CATEGORIAS)
  const nombradas = new Set(conNombre.map(([categoria]) => categoria))

  const filas = conNombre.map(([categoria, total]) =>
    fila(categoria, total, suma.get(categoria) ?? 0),
  )

  // El resto suma también lo habitual que este mes todavía no apareció.
  const totalResto = sumar(...delMes.slice(MAX_CATEGORIAS).map(([, total]) => total))
  const habitualResto = sumar(
    ...[...suma].filter(([categoria]) => !nombradas.has(categoria)).map(([, total]) => total),
  )
  if (totalResto > 0 || habitualResto > 0) {
    filas.push(fila('Otras', totalResto, habitualResto, true))
  }
  return filas
}
