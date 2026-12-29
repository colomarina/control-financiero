/**
 * Cerrar el mes: cargar desde Presupuesto lo que se gastó y no se anotó.
 *
 * Puro. Acá se decide cuándo se puede, con qué fecha, qué líneas entran y qué
 * es un envío válido. No hay estado "cerrado": el movimiento es el hecho, y que
 * a una línea no le quede plata se deriva, como todo lo demás.
 */
import type { FormaPago, MovimientoDetalle } from '@/lib/schemas/movimiento'
import type { Tarjeta } from '@/lib/schemas/tarjeta'
import type { GastoCierre } from '@/lib/schemas/cierre'
import type { Cuota } from './cuotas'
import type { FilaPresupuesto } from './presupuesto'
import { formatoARS } from './dinero'
import { diaDe, diasDelMes, mesDe, sumarMeses, type FechaISO, type Mes } from './fechas'
import { ultimaFormaPorComercio } from './frecuentes'
import { tarjetaMasUsada, ultimaTarjetaPorComercio, usaTarjeta } from './tarjetas'

/**
 * Cuántos días antes de fin de mes se habilita. Cargar el mes entero el día 5
 * dispararía el ritmo diario y con él el cierre estimado. Los mismos días, ya
 * en el mes siguiente, se sigue ofreciendo cerrar el anterior.
 */
export const DIAS_CIERRE = 7

const conDia = (mes: Mes, dia: number): FechaISO => `${mes}-${String(dia).padStart(2, '0')}`

/** El primer día en que se puede cerrar un mes: `"2026-02"` -> `"2026-02-22"`. */
export function aperturaDelCierre(mes: Mes): FechaISO {
  return conDia(mes, diasDelMes(mes) - DIAS_CIERRE + 1)
}

/**
 * Los últimos siete días del mes en curso y todos los meses cerrados. Un mes
 * futuro abre más adelante, así que la misma comparación lo deja afuera.
 */
export function puedeCerrar(mes: Mes, hoy: FechaISO): boolean {
  return hoy >= aperturaDelCierre(mes)
}

/**
 * El mes que terminó hace nada, del 1 al 7. El 2 de enero Presupuesto abre en
 * enero, y sin esto el cierre de diciembre queda a una flecha que nadie toca.
 */
export function mesAnteriorPorCerrar(hoy: FechaISO): Mes | null {
  return diaDe(hoy) <= DIAS_CIERRE ? sumarMeses(mesDe(hoy), -1) : null
}

/** Con qué fecha se carga: hoy, o el último día del mes si ya cerró. */
export function fechaDelCierre(mes: Mes, hoy: FechaISO): FechaISO {
  return mesDe(hoy) === mes ? hoy : conDia(mes, diasDelMes(mes))
}

export interface LineaCierre {
  comercioId: string
  comercio: string
  planeado: number
  real: number
  /** Lo que queda del plan: el monto propuesto y también el máximo. */
  falta: number
  /** `null`: nunca se pagó ahí, hay que elegirla. */
  formaPago: FormaPago | null
  /** Siempre propuesta; solo se usa si la forma de pago pasa por una tarjeta. */
  tarjetaId: string | null
  /**
   * Hay una cuota de ese comercio este mes. Presupuesto no cuenta cuotas, así
   * que la línea figura con plata aunque ya se haya pagado: arranca desmarcada.
   */
  conCuota: boolean
}

/** Las líneas del plan a las que les queda plata, con cómo se pagaron la última vez. */
export function lineasPorCerrar({
  filas,
  cuotas,
  movs,
  tarjetas,
}: {
  filas: FilaPresupuesto[]
  /** Las cuotas del mes. Solo avisan: no cambian ningún monto. */
  cuotas: Cuota[]
  /** Movimientos reales, sin cuotas: una cuota no es una elección de forma de pago. */
  movs: MovimientoDetalle[]
  tarjetas: Tarjeta[]
}): LineaCierre[] {
  const formas = ultimaFormaPorComercio(movs)
  const ultimaTarjeta = ultimaTarjetaPorComercio(movs, tarjetas)
  const tarjetaDefecto = tarjetaMasUsada(movs, tarjetas)
  const conCuota = new Set(cuotas.map((c) => c.comercioId))

  return filas
    .filter((f) => f.diferencia > 0)
    .map((f) => ({
      comercioId: f.comercioId,
      comercio: f.comercio,
      planeado: f.planeado,
      real: f.real,
      falta: f.diferencia,
      formaPago: formas[f.comercioId] ?? null,
      tarjetaId: ultimaTarjeta[f.comercioId] ?? tarjetaDefecto,
      conCuota: conCuota.has(f.comercioId),
    }))
}

/** Qué está mal en un monto, o `null`. La usan la pantalla y el server. */
export function problemaDeMonto(centavos: number | null, falta: number): string | null {
  if (centavos === null || !Number.isInteger(centavos) || centavos <= 0) {
    return 'Poné un monto mayor a cero.'
  }
  if (centavos > falta) return `El máximo es ${formatoARS(falta)}, lo que queda del plan.`
  return null
}

/**
 * ¿Se puede guardar este lote? Recibe las filas recalculadas contra la base, no
 * lo que mostraba la pantalla. Con un solo gasto mal, no se guarda ninguno.
 */
export function validarCierre(
  filas: FilaPresupuesto[],
  gastos: GastoCierre[],
  tarjetas: Tarjeta[],
): { ok: true } | { ok: false; error: string } {
  const unicos = (xs: string[]) => new Set(xs).size === xs.length
  if (!unicos(gastos.map((g) => g.comercioId)) || !unicos(gastos.map((g) => g.id))) {
    return { ok: false, error: 'Hay una línea repetida.' }
  }

  const porComercio = new Map(filas.map((f) => [f.comercioId, f]))
  const activas = new Set(tarjetas.filter((t) => t.activa).map((t) => t.id))

  for (const g of gastos) {
    const fila = porComercio.get(g.comercioId)
    if (!fila) return { ok: false, error: 'Una de las líneas ya no está en el plan.' }
    if (fila.diferencia <= 0) {
      return { ok: false, error: `A ${fila.comercio} ya no le queda plata.` }
    }

    const problema = problemaDeMonto(g.importeCentavos, fila.diferencia)
    if (problema) return { ok: false, error: `${fila.comercio}: ${problema}` }

    // Sin ninguna tarjeta activa no hay qué elegir: se guarda sin, como en Cargar.
    if (usaTarjeta(g.formaPago) && activas.size > 0 && !activas.has(g.tarjetaId ?? '')) {
      return { ok: false, error: `${fila.comercio}: elegí con qué tarjeta pagaste.` }
    }
  }
  return { ok: true }
}
