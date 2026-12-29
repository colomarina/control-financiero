import 'server-only'
import { crearCliente } from './client'
import type { FormaPago, MovimientoDetalle } from '@/lib/schemas/movimiento'
import { diasDelMes, type Mes } from '@/lib/core/fechas'
import { fallaDb } from '@/lib/db/errores'
import { leerPaginado } from '@/lib/db/paginar'

/**
 * Repositorio de movimientos.
 *
 * Lee de la vista `movimientos_detalle`, que ya resuelve el join con comercios.
 * La vista NO agrega nada: los totales los calcula `/lib/core/gastos.ts`.
 */

const COLUMNAS =
  'id, fecha, comercio_id, importe_centavos, forma_pago, banco, tarjeta, nota, ' +
  'comercio, categoria, subcategoria, es_fijo, puntual, tarjeta_id, tarjeta_nombre, tarjeta_red'

type FilaDetalle = {
  id: string
  fecha: string
  comercio_id: string
  importe_centavos: number
  forma_pago: FormaPago
  banco: string | null
  tarjeta: string | null
  nota: string | null
  comercio: string
  categoria: string
  subcategoria: string | null
  es_fijo: boolean
  puntual: boolean | null
  tarjeta_id: string | null
  tarjeta_nombre: string | null
  tarjeta_red: 'visa' | 'mastercard' | 'amex' | null
}

function aDominio(f: FilaDetalle): MovimientoDetalle {
  return {
    id: f.id,
    fecha: f.fecha,
    comercioId: f.comercio_id,
    importeCentavos: Number(f.importe_centavos),
    formaPago: f.forma_pago,
    banco: f.banco,
    tarjeta: f.tarjeta,
    nota: f.nota,
    comercio: f.comercio,
    categoria: f.categoria,
    subcategoria: f.subcategoria,
    esFijo: f.es_fijo,
    puntual: f.puntual,
    tarjetaId: f.tarjeta_id,
    tarjetaNombre: f.tarjeta_nombre,
    tarjetaRed: f.tarjeta_red,
  }
}

/** El primer y el último día de un mes, como fechas ISO. */
function rangoDelMes(mes: Mes): [string, string] {
  return [`${mes}-01`, `${mes}-${String(diasDelMes(mes)).padStart(2, '0')}`]
}

/**
 * Los movimientos de un mes. Filtra por rango de fechas (no por `to_char`)
 * para que use el índice `movimientos_user_fecha_ix`.
 */
export async function getMovimientosDelMes(mes: Mes): Promise<MovimientoDetalle[]> {
  const [desde, hasta] = rangoDelMes(mes)
  const supabase = await crearCliente()
  const filas = await leerPaginado<FilaDetalle>(async (d, h) => {
    const { data, error } = await supabase
      .from('movimientos_detalle')
      .select(COLUMNAS)
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .order('fecha', { ascending: false })
      .order('id')
      .range(d, h)
    if (error) fallaDb('leer los movimientos', error)
    return data as unknown as FilaDetalle[]
  })
  return filas.map(aDominio)
}

/**
 * Los movimientos desde un mes en adelante. Lo usa la predicción, que necesita
 * el mes actual más los meses de histórico en una sola consulta.
 */
export async function getMovimientosDesde(mes: Mes): Promise<MovimientoDetalle[]> {
  const supabase = await crearCliente()
  const filas = await leerPaginado<FilaDetalle>(async (d, h) => {
    const { data, error } = await supabase
      .from('movimientos_detalle')
      .select(COLUMNAS)
      .gte('fecha', `${mes}-01`)
      .order('fecha', { ascending: false })
      .order('id')
      .range(d, h)
    if (error) fallaDb('leer los movimientos', error)
    return data as unknown as FilaDetalle[]
  })
  return filas.map(aDominio)
}

export async function crearMovimiento(m: {
  fecha: string
  comercioId: string
  importeCentavos: number
  formaPago: FormaPago
  banco: string | null
  tarjeta: string | null
  nota: string | null
  puntual: boolean | null
  tarjetaId: string | null
}): Promise<void> {
  const supabase = await crearCliente()
  const { error } = await supabase.from('movimientos').insert({
    fecha: m.fecha,
    comercio_id: m.comercioId,
    importe_centavos: m.importeCentavos,
    forma_pago: m.formaPago,
    banco: m.banco,
    tarjeta: m.tarjeta,
    nota: m.nota,
    puntual: m.puntual,
    tarjeta_id: m.tarjetaId,
  })

  if (error) fallaDb('guardar el movimiento', error)
}

/** `unique_violation` de Postgres: la clave primaria ya existe. */
const CLAVE_REPETIDA = '23505'

/**
 * Crea varios movimientos en un solo insert: entran todos o ninguno. Los ids
 * los pone quien llama. Si alguno ya existe no se guarda nada y devuelve
 * `'repetidos'`: es el mismo envío que llegó dos veces.
 */
export async function crearMovimientos(
  ms: {
    id: string
    fecha: string
    comercioId: string
    importeCentavos: number
    formaPago: FormaPago
    puntual: boolean | null
    tarjetaId: string | null
  }[],
): Promise<'creados' | 'repetidos'> {
  const supabase = await crearCliente()
  const { error } = await supabase.from('movimientos').insert(
    ms.map((m) => ({
      id: m.id,
      fecha: m.fecha,
      comercio_id: m.comercioId,
      importe_centavos: m.importeCentavos,
      forma_pago: m.formaPago,
      puntual: m.puntual,
      tarjeta_id: m.tarjetaId,
    })),
  )

  if (error?.code === CLAVE_REPETIDA) return 'repetidos'
  if (error) fallaDb('guardar los gastos', error)
  return 'creados'
}

/** Cuántos de estos movimientos existen. */
export async function contarMovimientos(ids: string[]): Promise<number> {
  const supabase = await crearCliente()
  const { data, error } = await supabase.from('movimientos').select('id').in('id', ids)
  if (error) fallaDb('leer los gastos', error)
  return data.length
}

/** Borra varios movimientos en un solo delete. Devuelve cuántos había. */
export async function borrarMovimientos(ids: string[]): Promise<number> {
  const supabase = await crearCliente()
  const { data, error } = await supabase.from('movimientos').delete().in('id', ids).select('id')
  if (error) fallaDb('borrar los gastos', error)
  return data.length
}

export async function borrarMovimiento(id: string): Promise<void> {
  const supabase = await crearCliente()
  const { data, error } = await supabase.from('movimientos').delete().eq('id', id).select('id')
  if (error) fallaDb('borrar el movimiento', error)
  if (data.length === 0) throw new Error('No encontré ese gasto.')
}

/** Un movimiento por id, o `null` si no existe (o no es de este usuario: lo filtra el RLS). */
export async function getMovimiento(id: string): Promise<MovimientoDetalle | null> {
  const supabase = await crearCliente()
  const { data, error } = await supabase
    .from('movimientos_detalle')
    .select(COLUMNAS)
    .eq('id', id)
    .maybeSingle()

  if (error) fallaDb('leer el movimiento', error)
  return data ? aDominio(data as unknown as FilaDetalle) : null
}

export async function actualizarMovimiento(
  id: string,
  m: {
    fecha: string
    comercioId: string
    importeCentavos: number
    formaPago: FormaPago
    banco: string | null
    tarjeta: string | null
    nota: string | null
    puntual: boolean | null
    tarjetaId: string | null
  },
): Promise<void> {
  const supabase = await crearCliente()
  const { data, error } = await supabase
    .from('movimientos')
    .update({
      fecha: m.fecha,
      comercio_id: m.comercioId,
      importe_centavos: m.importeCentavos,
      forma_pago: m.formaPago,
      banco: m.banco,
      tarjeta: m.tarjeta,
      nota: m.nota,
      puntual: m.puntual,
      tarjeta_id: m.tarjetaId,
    })
    .eq('id', id)
    .select('id')

  if (error) fallaDb('actualizar el movimiento', error)
  if (data.length === 0) throw new Error('No encontré ese gasto.')
}
