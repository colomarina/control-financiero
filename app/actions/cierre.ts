'use server'

import { revalidatePath } from 'next/cache'
import { cierreSchema, idsCierreSchema } from '@/lib/schemas/cierre'
import { fechaDelCierre, puedeCerrar, validarCierre } from '@/lib/core/cierre'
import { hoyISO } from '@/lib/core/fechas'
import { presupuestoVsReal } from '@/lib/core/presupuesto'
import { usaTarjeta } from '@/lib/core/tarjetas'
import {
  borrarMovimientos,
  contarMovimientos,
  crearMovimientos,
  getMovimientosDelMes,
} from '@/lib/db/movimientos'
import { getPlanDelMes } from '@/lib/db/presupuesto'
import { getTarjetas } from '@/lib/db/tarjetas'

export type ResultadoCierre =
  | { ok: true; mensaje: string; ids: string[] }
  | { ok: false; error: string }

/**
 * Carga lo que faltaba de una o varias líneas del plan, todo o nada.
 *
 * Igual que `moverPlataPlan`, recalcula contra la base y no contra lo que
 * mostraba la pantalla: si una línea se completó en otra pestaña, no entra
 * ninguna. Antes mira si los ids ya existen, porque el mismo envío repetido
 * (doble tap, una respuesta que se perdió) no es un error: ya está cargado.
 *
 * Los movimientos son solo los reales, como en toda la pantalla de presupuesto.
 */
export async function cerrarMes(entrada: unknown): Promise<ResultadoCierre> {
  const parsed = cierreSchema.safeParse(entrada)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const { mes, gastos } = parsed.data

  const hoy = hoyISO()
  if (!puedeCerrar(mes, hoy)) {
    return { ok: false, error: 'Ese mes todavía no se puede cerrar.' }
  }

  const ids = gastos.map((g) => g.id)
  const cargado: ResultadoCierre = {
    ok: true,
    mensaje: ids.length === 1 ? 'Gasto cargado.' : `${ids.length} gastos cargados.`,
    ids,
  }

  const yaEstan = async () => (await contarMovimientos(ids)) === ids.length

  try {
    if (!(await yaEstan())) {
      const [plan, movs, tarjetas] = await Promise.all([
        getPlanDelMes(mes),
        getMovimientosDelMes(mes),
        getTarjetas(),
      ])
      const r = validarCierre(presupuestoVsReal(plan, movs, mes), gastos, tarjetas)
      // El envío gemelo puede haber entrado entre la primera mirada y esta: ahí
      // la línea figura completa, pero por este mismo lote.
      if (!r.ok) {
        return (await yaEstan()) ? cargado : { ok: false, error: `No se cargó nada. ${r.error}` }
      }

      const fecha = fechaDelCierre(mes, hoy)
      const resultado = await crearMovimientos(
        gastos.map((g) => ({
          id: g.id,
          fecha,
          comercioId: g.comercioId,
          importeCentavos: g.importeCentavos,
          formaPago: g.formaPago,
          // `false` y no `null`: es gasto de todos los días que se anotó junto.
          // Con `null`, el umbral podría sacarlo del ritmo como compra puntual.
          puntual: false,
          tarjetaId: usaTarjeta(g.formaPago) ? g.tarjetaId : null,
        })),
      )
      // Dos envíos iguales a la vez: el otro ganó. Solo es un éxito si están todos.
      if (resultado === 'repetidos' && !(await yaEstan())) {
        return { ok: false, error: 'No se cargó nada. Volvé a entrar y probá de nuevo.' }
      }
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'No pude cargar los gastos.' }
  }

  // Mueve topes, predicción, meta, fijos e historial, no solo Presupuesto.
  revalidatePath('/', 'layout')
  return cargado
}

/** El "Deshacer" del toast: borra el lote entero. */
export async function deshacerCierre(
  ids: unknown,
): Promise<{ ok: true; mensaje: string } | { ok: false; error: string }> {
  const parsed = idsCierreSchema.safeParse(ids)
  if (!parsed.success) return { ok: false, error: 'No encontré esos gastos.' }

  try {
    await borrarMovimientos(parsed.data)
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'No pude deshacerlo.' }
  }

  revalidatePath('/', 'layout')
  return { ok: true, mensaje: 'Deshecho. No quedó nada cargado.' }
}
