/**
 * El plan a largo plazo: a dónde se quiere llegar y cuánto hay que aportar por
 * mes. Es una referencia, no una predicción: supone un rendimiento fijo.
 */
import { mesesEntre, type Mes } from './fechas'

export const PLAN_LIBERTAD = {
  /** El patrimonio objetivo, en centavos de dólar de hoy. */
  metaUsdCentavos: 22_500_000,
  /** La edad de la meta, y el mes en que se cumple. */
  edad: 60,
  hasta: '2057-12' as Mes,
  /** El ingreso mensual buscado, en centavos de peso con el poder de compra de hoy. */
  ingresoArsCentavos: 100_000_000,
  /** Rendimiento anual por encima de la inflación. */
  rendimientoReal: 0.05,
}

/**
 * Cuánto aportar por mes, en centavos de dólar de hoy, para que `valor` llegue
 * a `meta`. `0` si ya alcanza sin aportar; `null` si no queda plazo.
 */
export function aporteNecesario(p: {
  valor: number
  meta: number
  meses: number
  rendimientoAnual: number
}): number | null {
  if (p.valor >= p.meta) return 0
  if (p.meses <= 0) return null
  const mensual = (1 + p.rendimientoAnual) ** (1 / 12) - 1
  const crecimiento = (1 + mensual) ** p.meses
  const porAporte = mensual === 0 ? p.meses : (crecimiento - 1) / mensual
  return Math.max(0, Math.round((p.meta - p.valor * crecimiento) / porAporte))
}

/** Dónde se está parado hoy respecto del plan. */
export function estadoDelPlan(valor: number, mes: Mes) {
  const { metaUsdCentavos: meta, hasta, rendimientoReal } = PLAN_LIBERTAD
  const meses = mesesEntre(mes, hasta)
  return {
    pct: (valor / meta) * 100,
    aniosQueFaltan: Math.max(0, Math.round(meses / 12)),
    aporteMensual: aporteNecesario({ valor, meta, meses, rendimientoAnual: rendimientoReal }),
  }
}
