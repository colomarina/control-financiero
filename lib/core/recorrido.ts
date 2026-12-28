import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import { esCuota } from './cuotas'
import { sumar } from './dinero'
import { diaDe, diasDelMes, mesesAnteriores, type Mes } from './fechas'
import { TOPE_DE_FORMA_PAGO, movimientosDelMes } from './gastos'
import type { Prediccion } from './prediccion'
import type { Tope } from './puntuales'

/**
 * El recorrido del mes: lo gastado contra un tope, acumulado día por día.
 * Es el gráfico principal del dashboard de desktop.
 *
 * Recibe la lista que ve el tope: movimientos **y** cuotas. No predice nada:
 * el cierre sale de `prediccionDelTope`, igual que en el celular.
 */

/** Un punto por día. `null` = esa serie no tiene valor ese día. */
export interface PuntoRecorrido {
  dia: number
  /** Lo acumulado hasta ese día. `null` después de hoy. */
  real: number | null
  /** Lo que solés llevar ese día. `null` sin histórico. */
  habitual: number | null
  /** El camino al cierre normal. Arranca hoy, en lo gastado. */
  estimado: number | null
  /** Entre el cierre optimista y el pesimista. */
  rango: [number, number] | null
}

/**
 * Acumulado por día (posición 0 = día 1) hasta `hasta`.
 *
 * Las cuotas entran el día 1: son plata comprometida desde el principio, y así
 * las cuenta el tope. Lo que tiene fecha posterior a `hasta` cae en `hasta`,
 * para que el último punto sea siempre el total.
 */
function acumulado(movs: MovimientoDetalle[], hasta: number): number[] {
  const porDia = new Array<number>(hasta).fill(0)
  for (const m of movs) {
    const dia = esCuota(m) ? 1 : Math.min(diaDe(m.fecha), hasta)
    porDia[dia - 1] += m.importeCentavos
  }
  let suma = 0
  return porDia.map((x) => (suma += x))
}

/**
 * El acumulado de un mes típico: el promedio de los meses de histórico que
 * tengan datos. Los meses de distinto largo se ajustan al de `mes`: al más
 * corto se le repite el total, y el más largo cierra entero el último día.
 */
function mesHabitual(
  movs: MovimientoDetalle[],
  mes: Mes,
  mesesHistorico: number,
  tope: Tope,
): number[] | null {
  const dias = diasDelMes(mes)
  const meses = mesesAnteriores(mes, mesesHistorico)
    .map((m) => movimientosDelMes(movs, m))
    .filter((delMes) => delMes.length > 0)
    .map((delMes) =>
      acumulado(
        delMes.filter((m) => TOPE_DE_FORMA_PAGO[m.formaPago] === tope),
        dias,
      ),
    )
  if (meses.length === 0) return null
  return Array.from({ length: dias }, (_, i) =>
    Math.round(sumar(...meses.map((m) => m[i])) / meses.length),
  )
}

export function recorridoDelMes(args: {
  movs: MovimientoDetalle[]
  mes: Mes
  tope: Tope
  diaActual: number
  mesesHistorico: number
  prediccion: Prediccion
}): PuntoRecorrido[] {
  const { movs, mes, tope, diaActual, mesesHistorico, prediccion } = args
  const dias = diasDelMes(mes)
  const hoy = Math.max(1, Math.min(diaActual, dias))

  const real = acumulado(
    movimientosDelMes(movs, mes).filter((m) => TOPE_DE_FORMA_PAGO[m.formaPago] === tope),
    hoy,
  )
  const habitual = mesHabitual(movs, mes, mesesHistorico, tope)
  const gastado = real[hoy - 1]

  /** De lo gastado hoy al cierre, en línea recta. */
  const hacia = (cierre: number, dia: number) =>
    Math.round(gastado + ((cierre - gastado) * (dia - hoy)) / (dias - hoy))

  return Array.from({ length: dias }, (_, i) => {
    const dia = i + 1
    const proyecta = prediccion.status === 'proyeccion' && hoy < dias && dia >= hoy
    return {
      dia,
      real: dia <= hoy ? real[i] : null,
      habitual: habitual ? habitual[i] : null,
      estimado: proyecta ? hacia(prediccion.normal, dia) : null,
      rango: proyecta
        ? [hacia(prediccion.optimista, dia), hacia(prediccion.pesimista, dia)]
        : null,
    }
  })
}
