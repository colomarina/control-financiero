import 'server-only'
import { z } from 'zod'
import { aCentavos } from '@/lib/core/dinero'
import type { FechaISO } from '@/lib/core/fechas'
import { precioEnFecha } from '@/lib/core/precios'
import { pedir } from './pedir'

/** El dólar MEP, en centavos de peso. Siempre el de venta: es lo que cuesta comprarlo. */
export async function mepDeHoy(): Promise<number | null> {
  const r = await pedir(
    'https://dolarapi.com/v1/dolares/bolsa',
    z.object({ venta: z.number().positive() }),
  )
  return r && aCentavos(r.venta)
}

export async function mepHistorico(fecha: FechaISO): Promise<number | null> {
  const serie = await pedir(
    'https://api.argentinadatos.com/v1/cotizaciones/dolares/bolsa',
    z.array(z.object({ fecha: z.string(), venta: z.number() })),
    3600,
  )
  const mep = serie && precioEnFecha(serie.map((f) => ({ fecha: f.fecha, precio: f.venta })), fecha)
  return mep ? aCentavos(mep) : null
}
