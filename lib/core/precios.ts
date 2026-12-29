/** Lo que hay que entender de las listas de precios. Puro; el fetch va en `lib/precios`. */
import type { FechaISO } from './fechas'

export interface PrecioLista {
  ticker: string
  precioCentavos: number
}

/**
 * Saca las variantes en dólares: `AL30D` y `AL30C` son `AL30` pagado en
 * dólares. La letra sola no alcanza —`BAC` no es `BA` en dólares—, así que
 * además el precio tiene que ser cientos de veces menor que el del original.
 */
export function soloEnPesos(lista: PrecioLista[]): PrecioLista[] {
  const precio = new Map(lista.map((p) => [p.ticker, p.precioCentavos]))
  return lista.filter((p) => {
    if (!/[DC]$/.test(p.ticker)) return true
    const original = precio.get(p.ticker.slice(0, -1))
    return original === undefined || original < p.precioCentavos * 200
  })
}

/** El precio de `fecha`; si ese día no hubo, el anterior, hasta 7 días atrás. */
export function precioEnFecha(
  serie: Array<{ fecha: FechaISO; precio: number }>,
  fecha: FechaISO,
): number | null {
  let mejor: { fecha: FechaISO; precio: number } | null = null
  for (const p of serie) {
    if (p.fecha <= fecha && p.precio > 0 && (!mejor || p.fecha > mejor.fecha)) mejor = p
  }
  if (!mejor) return null
  const dias = (Date.parse(fecha) - Date.parse(mejor.fecha)) / 86_400_000
  return dias <= 7 ? mejor.precio : null
}
