import 'server-only'
import { crearCliente, usuarioRequerido } from './client'
import { fallaDb } from './errores'
import { leerPaginado } from './paginar'
import type { ClaseActivo, Cotizacion, NuevaOperacion, Operacion, TipoOperacion } from '@/lib/schemas/operacion'

/** Repositorio de inversiones: las operaciones y los precios guardados. */

type FilaOperacion = {
  id: string
  tipo: TipoOperacion
  ticker: string
  clase: ClaseActivo
  fecha: string
  cantidad: number
  usd_centavos: number
  ars_centavos: number | null
  mep_centavos: number | null
  aproximado: boolean
  cobrado_usd_centavos: number
}

const COLUMNAS =
  'id, tipo, ticker, clase, fecha, cantidad, usd_centavos, ars_centavos, mep_centavos, aproximado, cobrado_usd_centavos'

const numero = (v: number | null) => (v === null ? null : Number(v))

function aDominio(f: FilaOperacion): Operacion {
  return {
    id: f.id,
    tipo: f.tipo,
    ticker: f.ticker,
    clase: f.clase,
    fecha: f.fecha,
    cantidad: Number(f.cantidad),
    usdCentavos: Number(f.usd_centavos),
    arsCentavos: numero(f.ars_centavos),
    mepCentavos: numero(f.mep_centavos),
    aproximado: f.aproximado,
    cobradoUsdCentavos: Number(f.cobrado_usd_centavos),
  }
}

function aFila(o: NuevaOperacion) {
  return {
    tipo: o.tipo,
    ticker: o.ticker,
    clase: o.clase,
    fecha: o.fecha,
    cantidad: o.cantidad,
    usd_centavos: o.usdCentavos,
    ars_centavos: o.arsCentavos,
    mep_centavos: o.mepCentavos,
    aproximado: o.aproximado,
    cobrado_usd_centavos: o.cobradoUsdCentavos,
  }
}

/** Todas las operaciones, de la más vieja a la más nueva. */
export async function getOperaciones(): Promise<Operacion[]> {
  const supabase = await crearCliente()
  const filas = await leerPaginado<FilaOperacion>(async (d, h) => {
    const { data, error } = await supabase
      .from('operaciones')
      .select(COLUMNAS)
      .order('fecha')
      .order('created_at')
      .order('id')
      .range(d, h)
    if (error) fallaDb('leer las inversiones', error)
    return data as FilaOperacion[]
  })
  return filas.map(aDominio)
}

export async function crearOperacion(o: NuevaOperacion): Promise<void> {
  const supabase = await crearCliente()
  const { error } = await supabase.from('operaciones').insert(aFila(o))
  if (error) fallaDb('guardar la operación', error)
}

export async function actualizarOperacion(id: string, o: NuevaOperacion): Promise<void> {
  const supabase = await crearCliente()
  const { data, error } = await supabase.from('operaciones').update(aFila(o)).eq('id', id).select('id')
  if (error) fallaDb('guardar la operación', error)
  if (data.length === 0) throw new Error('No encontré esa operación.')
}

export async function borrarOperacion(id: string): Promise<void> {
  const supabase = await crearCliente()
  const { data, error } = await supabase.from('operaciones').delete().eq('id', id).select('id')
  if (error) fallaDb('borrar la operación', error)
  if (data.length === 0) throw new Error('No encontré esa operación.')
}

/** El último precio guardado de cada ticker. */
export async function getUltimasCotizaciones(): Promise<Map<string, Cotizacion>> {
  const supabase = await crearCliente()
  type Fila = { ticker: string; fecha: string; precio_centavos: number; consultado_en: string }
  const filas = await leerPaginado<Fila>(async (d, h) => {
    const { data, error } = await supabase
      .from('cotizaciones')
      .select('ticker, fecha, precio_centavos, consultado_en')
      .order('fecha')
      .order('ticker')
      .range(d, h)
    if (error) fallaDb('leer los precios guardados', error)
    return data as Fila[]
  })
  // De la más vieja a la más nueva: la última pisa a las anteriores.
  return new Map(
    filas.map((f) => [
      f.ticker,
      {
        ticker: f.ticker,
        fecha: f.fecha,
        precioCentavos: Number(f.precio_centavos),
        consultadoEn: f.consultado_en,
      },
    ]),
  )
}

/** Guarda (o pisa) el precio del día de cada ticker. */
export async function guardarCotizaciones(cotizaciones: Cotizacion[]): Promise<void> {
  if (cotizaciones.length === 0) return
  const supabase = await crearCliente()
  const userId = await usuarioRequerido()
  const { error } = await supabase.from('cotizaciones').upsert(
    cotizaciones.map((c) => ({
      user_id: userId,
      ticker: c.ticker,
      fecha: c.fecha,
      precio_centavos: c.precioCentavos,
      consultado_en: c.consultadoEn,
    })),
    { onConflict: 'user_id,ticker,fecha' },
  )
  if (error) fallaDb('guardar los precios', error)
}
