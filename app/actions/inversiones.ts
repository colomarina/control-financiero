'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { parsearImporte } from '@/lib/core/dinero'
import { fechaCorta, hoyISO } from '@/lib/core/fechas'
import { aDolares, faltaCantidad, importeEnPesos } from '@/lib/core/inversiones'
import {
  actualizarOperacion,
  borrarOperacion,
  crearOperacion,
  getOperaciones,
  guardarCotizaciones,
} from '@/lib/db/inversiones'
import { mepDe, precioDe } from '@/lib/precios'
import { operacionSchema, type NuevaOperacion, type Operacion } from '@/lib/schemas/operacion'

export type EstadoOperacion = { ok: true; mensaje: string } | { ok: false; error: string }

const falla = (e: unknown, porDefecto: string): EstadoOperacion => ({
  ok: false,
  error: e instanceof Error ? e.message : porDefecto,
})

const activoSchema = operacionSchema.pick({ ticker: true, clase: true })
const consultaSchema = activoSchema.extend({
  fecha: operacionSchema.shape.fecha.refine((f) => f <= hoyISO(), 'La fecha no puede ser futura'),
})

/** El precio de ese día, para completar el campo. `null` si no se consigue. */
export async function sugerirPrecio(consulta: {
  ticker: string
  clase: string
  fecha: string
}): Promise<number | null> {
  const parsed = consultaSchema.safeParse(consulta)
  if (!parsed.success) return null
  return precioDe(parsed.data.ticker, parsed.data.clase, parsed.data.fecha)
}

const formSchema = consultaSchema.extend({
  id: z.uuid().optional(),
  tipo: z.enum(['inicial', 'compra', 'venta', 'cobro']),
  /** Vacía en un cobro. */
  cantidad: z.coerce.number('La cantidad no es un número válido').int('La cantidad va sin decimales').nonnegative(),
  /** Precio de cada uno en una compra o venta; el total en un cobro o un saldo inicial. */
  importe: z.int('El importe no es un número válido').positive('El importe tiene que ser mayor a cero'),
  moneda: z.enum(['ars', 'usd']),
  aproximado: z.boolean(),
  cobrado: z.int('Lo cobrado no es un número válido').nonnegative(),
})

/** Alta (sin `id`) o edición (con `id`). No crea ni toca ningún movimiento. */
export async function guardarOperacion(formData: FormData): Promise<EstadoOperacion> {
  const crudo = (k: string) => String(formData.get(k) ?? '').trim()
  const parsed = formSchema.safeParse({
    id: crudo('id') || undefined,
    tipo: crudo('tipo'),
    ticker: crudo('ticker'),
    clase: crudo('clase') || undefined,
    fecha: crudo('fecha'),
    cantidad: crudo('cantidad').replace(/\./g, '') || '0',
    importe: parsearImporte(crudo('importe')) ?? undefined,
    moneda: crudo('moneda') || 'ars',
    aproximado: crudo('aproximado') === 'si',
    cobrado: crudo('cobrado') === '' ? 0 : (parsearImporte(crudo('cobrado')) ?? undefined),
  })
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const { id, tipo, ticker, clase, fecha, cantidad, importe, moneda, aproximado, cobrado } = parsed.data
  if (tipo !== 'cobro' && cantidad === 0) return { ok: false, error: 'Poné la cantidad.' }

  try {
    const ops = await getOperaciones()
    const anterior = id ? ops.find((o) => o.id === id) : undefined
    if (id && !anterior) return { ok: false, error: 'No encontré esa operación.' }
    if (tipo === 'cobro' && !ops.some((o) => o.ticker === ticker && o.tipo !== 'cobro')) {
      return { ok: false, error: `No tenés ${ticker} cargado.` }
    }

    const base = {
      tipo,
      ticker,
      clase,
      fecha,
      cantidad: tipo === 'cobro' ? 0 : cantidad,
      aproximado,
      cobradoUsdCentavos: tipo === 'inicial' ? cobrado : 0,
    }
    let nueva: NuevaOperacion
    if (tipo === 'inicial' || (tipo === 'cobro' && moneda === 'usd')) {
      nueva = { ...base, usdCentavos: importe, arsCentavos: null, mepCentavos: null }
    } else {
      // Editar sin cambiar la fecha conserva el dólar con que se guardó.
      const mep = (anterior?.fecha === fecha && anterior.mepCentavos) || (await mepDe(fecha))
      if (!mep) {
        return { ok: false, error: 'No pude conseguir el dólar de ese día. Probá de nuevo en un rato.' }
      }
      const ars = tipo === 'cobro' ? importe : importeEnPesos(cantidad, importe, clase)
      nueva = { ...base, usdCentavos: aDolares(ars, mep), arsCentavos: ars, mepCentavos: mep }
    }

    const error = sinRespaldo([...ops.filter((o) => o.id !== id), { ...nueva, id: id ?? 'nueva' }])
    if (error) return error

    if (id) await actualizarOperacion(id, nueva)
    else await crearOperacion(nueva)
  } catch (e) {
    return falla(e, 'No pude guardarla.')
  }

  revalidatePath('/inversiones')
  const nombre = { inicial: 'Saldo inicial', compra: 'Compra', venta: 'Venta', cobro: 'Cobro' }[tipo]
  const genero = tipo === 'compra' || tipo === 'venta' ? 'a' : 'o'
  return { ok: true, mensaje: `${nombre} guardad${genero}.` }
}

function sinRespaldo(ops: Operacion[]): EstadoOperacion | null {
  const falta = faltaCantidad(ops)
  return (
    falta && {
      ok: false,
      error: `Así quedaría vendido más ${falta.ticker} del que tenías el ${fechaCorta(falta.fecha)}.`,
    }
  )
}

export async function eliminarOperacion(id: string): Promise<EstadoOperacion> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: 'No encontré esa operación.' }
  try {
    const error = sinRespaldo((await getOperaciones()).filter((o) => o.id !== id))
    if (error) return error
    await borrarOperacion(id)
  } catch (e) {
    return falla(e, 'No pude borrarla.')
  }
  revalidatePath('/inversiones')
  return { ok: true, mensaje: 'Operación borrada.' }
}

const saltoSchema = activoSchema.extend({
  /** La cantidad nueva, o nada si el precio es correcto. */
  cantidad: z.coerce.number().int('La cantidad va sin decimales').positive('Poné la cantidad nueva').optional(),
})

/**
 * Responde al aviso de un precio que saltó: cambió la cantidad (se guarda un
 * ajuste) o el precio está bien. En los dos casos se acepta el precio nuevo.
 */
export async function resolverSalto(formData: FormData): Promise<EstadoOperacion> {
  const cantidad = formData.get('cantidad')
  const parsed = saltoSchema.safeParse({
    ticker: formData.get('ticker'),
    clase: formData.get('clase'),
    cantidad: cantidad === null ? undefined : String(cantidad).replace(/\./g, ''),
  })
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const { ticker, clase } = parsed.data
  const fecha = hoyISO()

  try {
    const precio = await precioDe(ticker, clase, fecha)
    if (!precio) return { ok: false, error: 'No pude confirmar el precio. Probá de nuevo en un rato.' }
    if (parsed.data.cantidad) {
      await crearOperacion({
        tipo: 'ajuste',
        ticker,
        clase,
        fecha,
        cantidad: parsed.data.cantidad,
        usdCentavos: 0,
        arsCentavos: null,
        mepCentavos: null,
        aproximado: false,
        cobradoUsdCentavos: 0,
      })
    }
    await guardarCotizaciones([
      { ticker, fecha, precioCentavos: precio, consultadoEn: new Date().toISOString() },
    ])
  } catch (e) {
    return falla(e, 'No pude guardarlo.')
  }
  revalidatePath('/inversiones')
  return { ok: true, mensaje: parsed.data.cantidad ? 'Cantidad actualizada.' : 'Precio confirmado.' }
}
