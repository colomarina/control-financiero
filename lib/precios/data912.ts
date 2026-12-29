import 'server-only'
import { z } from 'zod'
import { aCentavos } from '@/lib/core/dinero'
import type { FechaISO } from '@/lib/core/fechas'
import { precioEnFecha, soloEnPesos, type PrecioLista } from '@/lib/core/precios'
import type { ClaseActivo } from '@/lib/schemas/operacion'
import { pedir } from './pedir'

/** Precios de acciones, cedears y bonos. Pública y gratuita, sin garantía. */
const BASE = 'https://data912.com'
const LISTA: Record<ClaseActivo, string> = {
  accion: 'arg_stocks',
  cedear: 'arg_cedears',
  bono: 'arg_bonds',
}
const SERIE: Record<ClaseActivo, string> = { accion: 'stocks', cedear: 'cedears', bono: 'bonds' }

const listaSchema = z.array(z.object({ symbol: z.string(), c: z.number().nullable() }))
const serieSchema = z.array(z.object({ date: z.string(), c: z.number().nullable() }))

/** Los precios de hoy de una clase entera, o `null` si la fuente no responde. */
export async function preciosDeHoy(clase: ClaseActivo, segundos = 0): Promise<PrecioLista[] | null> {
  const filas = await pedir(`${BASE}/live/${LISTA[clase]}`, listaSchema, segundos)
  return (
    filas &&
    soloEnPesos(
      filas
        .filter((f) => f.c !== null && f.c > 0)
        .map((f) => ({ ticker: f.symbol, precioCentavos: aCentavos(f.c!) })),
    )
  )
}

/** El cierre de una fecha pasada, en centavos de peso. */
export async function precioHistorico(
  ticker: string,
  clase: ClaseActivo,
  fecha: FechaISO,
): Promise<number | null> {
  const serie = await pedir(
    `${BASE}/historical/${SERIE[clase]}/${encodeURIComponent(ticker)}`,
    serieSchema,
    3600,
  )
  const precio = serie && precioEnFecha(serie.map((f) => ({ fecha: f.date, precio: f.c ?? 0 })), fecha)
  return precio ? aCentavos(precio) : null
}
