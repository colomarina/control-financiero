import 'server-only'
import { hoyISO, type FechaISO } from '@/lib/core/fechas'
import { esSaltoDePrecio } from '@/lib/core/inversiones'
import { TICKER_MEP, type ClaseActivo, type Cotizacion } from '@/lib/schemas/operacion'
import { getUltimasCotizaciones, guardarCotizaciones } from '@/lib/db/inversiones'
import { precioHistorico, preciosDeHoy } from './data912'
import { mepDeHoy, mepHistorico } from './mep'

/** Cada cuánto se vuelve a consultar. La pantalla se mira una vez por mes. */
const VIGENCIA_MS = 60 * 60 * 1000

export interface SaltoDePrecio {
  ticker: string
  clase: ClaseActivo
  anterior: number
  nuevo: number
}

export interface PreciosActuales {
  /** Centavos de peso por ticker. */
  precios: Map<string, number>
  mepCentavos: number | null
  /** El más viejo de los que se usan: no se puede prometer más frescura que esa. */
  consultadoEn: string | null
  saltos: SaltoDePrecio[]
}

/**
 * Los precios de la cartera. Si los guardados están viejos consulta las
 * fuentes y guarda; lo que no responda sigue con el último conocido. Un precio
 * que salta como un cambio de ratio no se usa ni se guarda: va en `saltos`
 * hasta que el usuario diga qué pasó.
 */
export async function preciosActuales(
  tenencias: ReadonlyMap<string, { clase: ClaseActivo }>,
): Promise<PreciosActuales> {
  const guardadas = await getUltimasCotizaciones()
  const limite = Date.now() - VIGENCIA_MS
  const vencida = (ticker: string) => {
    const c = guardadas.get(ticker)
    return !c || Date.parse(c.consultadoEn) < limite
  }

  const clases = new Set(
    [...tenencias].filter(([ticker]) => vencida(ticker)).map(([, t]) => t.clase),
  )
  const [mep, ...listas] = await Promise.all([
    vencida(TICKER_MEP) ? mepDeHoy() : null,
    ...[...clases].map((clase) => preciosDeHoy(clase)),
  ])

  const fecha = hoyISO()
  const consultadoEn = new Date().toISOString()
  const nuevas: Cotizacion[] = []
  const saltos: SaltoDePrecio[] = []
  if (mep) nuevas.push({ ticker: TICKER_MEP, fecha, precioCentavos: mep, consultadoEn })
  for (const p of listas.flatMap((l) => l ?? [])) {
    const tenencia = tenencias.get(p.ticker)
    if (!tenencia || !vencida(p.ticker)) continue
    const anterior = guardadas.get(p.ticker)?.precioCentavos
    if (anterior !== undefined && esSaltoDePrecio(anterior, p.precioCentavos)) {
      saltos.push({ ticker: p.ticker, clase: tenencia.clase, anterior, nuevo: p.precioCentavos })
      continue
    }
    nuevas.push({ ...p, fecha, consultadoEn })
  }

  // Guardar es para la próxima vez: si falla, la pantalla igual tiene los precios.
  try {
    await guardarCotizaciones(nuevas)
  } catch (e) {
    console.error('[precios] guardar', e instanceof Error ? e.message : e)
  }

  const vigentes = new Map(guardadas)
  for (const c of nuevas) vigentes.set(c.ticker, c)
  const usadas = [...tenencias.keys(), TICKER_MEP].flatMap((t) => vigentes.get(t) ?? [])

  return {
    precios: new Map([...vigentes].map(([t, c]) => [t, c.precioCentavos])),
    mepCentavos: vigentes.get(TICKER_MEP)?.precioCentavos ?? null,
    consultadoEn: usadas.map((c) => c.consultadoEn).sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null,
    saltos,
  }
}

/** El precio de un activo en una fecha, o `null` si no se consigue. */
export async function precioDe(
  ticker: string,
  clase: ClaseActivo,
  fecha: FechaISO,
): Promise<number | null> {
  if (fecha === hoyISO()) {
    const hoy = (await preciosDeHoy(clase, 300))?.find((p) => p.ticker === ticker)
    if (hoy) return hoy.precioCentavos
  }
  return precioHistorico(ticker, clase, fecha)
}

/** El dólar MEP de una fecha, o `null` si no se consigue. */
export async function mepDe(fecha: FechaISO): Promise<number | null> {
  return (fecha === hoyISO() ? await mepDeHoy() : null) ?? mepHistorico(fecha)
}
