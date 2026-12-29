/**
 * Inversiones: qué hay, cuánto se puso y cuánto vale. Puro.
 *
 * El usuario reinvierte todo lo que cobra, y de ahí sale la regla que ordena
 * el archivo: una compra pagada con cobros o con una venta **no es ahorro
 * nuevo**. Sin eso, la misma plata se contaría dos veces.
 */
import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import type { ClaseActivo, Operacion, TipoOperacion } from '@/lib/schemas/operacion'
import { sumar } from './dinero'
import { mesDe, mesesAnteriores, type FechaISO, type Mes } from './fechas'
import { normalizar } from './filtros'
import { infoDeActivo, ultimoPago, type Grupo } from './activos'

/** Los bonos cotizan cada 100 nominales. */
export const nominalesPorPrecio = (clase: ClaseActivo): number => (clase === 'bono' ? 100 : 1)

/** Lo que cuestan `cantidad` unidades, en centavos de peso. */
export function importeEnPesos(cantidad: number, precioCentavos: number, clase: ClaseActivo): number {
  return Math.round((cantidad * precioCentavos) / nominalesPorPrecio(clase))
}

/** Centavos de peso -> centavos de dólar. */
export function aDolares(arsCentavos: number, mepCentavos: number): number {
  return Math.round((arsCentavos * 100) / mepCentavos)
}

/** Centavos de dólar -> centavos de peso. */
export function aPesosMep(usdCentavos: number, mepCentavos: number): number {
  return Math.round((usdCentavos * mepCentavos) / 100)
}

/**
 * Dentro de un día, primero lo que deja plata y después lo que la usa. El
 * ajuste va último: dice con cuánto se terminó el día.
 */
const ORDEN: Record<TipoOperacion, number> = { inicial: 0, cobro: 1, venta: 2, compra: 3, ajuste: 4 }

export function ordenar(ops: Operacion[]): Operacion[] {
  return [...ops].sort((a, b) => a.fecha.localeCompare(b.fecha) || ORDEN[a.tipo] - ORDEN[b.tipo])
}

function aplicarCantidad(cantidad: number, op: Operacion): number {
  if (op.tipo === 'inicial' || op.tipo === 'compra') return cantidad + op.cantidad
  if (op.tipo === 'venta') return cantidad - op.cantidad
  if (op.tipo === 'ajuste') return op.cantidad
  return cantidad
}

/**
 * El primer activo que queda en negativo al cierre de algún día, o `null`.
 * Se corre antes de guardar y antes de borrar: sacar una compra también puede
 * dejar sin respaldo una venta posterior. Mira el cierre y no cada operación
 * para que valga comprar y vender el mismo día.
 */
export function faltaCantidad(ops: Operacion[]): { ticker: string; fecha: FechaISO } | null {
  const tenencia = new Map<string, number>()
  const orden = ordenar(ops)
  for (const [i, op] of orden.entries()) {
    tenencia.set(op.ticker, aplicarCantidad(tenencia.get(op.ticker) ?? 0, op))
    if (orden[i + 1]?.fecha === op.fecha) continue
    for (const [ticker, cantidad] of tenencia) {
      if (cantidad < 0) return { ticker, fecha: op.fecha }
    }
  }
  return null
}

/** Cuánto hay de cada activo hoy, solo los que quedan. */
export function tenencias(ops: Operacion[]): Map<string, { cantidad: number; clase: ClaseActivo }> {
  const r = new Map<string, { cantidad: number; clase: ClaseActivo }>()
  for (const op of ordenar(ops)) {
    r.set(op.ticker, {
      cantidad: aplicarCantidad(r.get(op.ticker)?.cantidad ?? 0, op),
      clase: op.clase,
    })
  }
  for (const [ticker, t] of r) if (t.cantidad <= 0) r.delete(ticker)
  return r
}

export interface ActivoEnCartera {
  ticker: string
  clase: ClaseActivo
  nombre: string
  explicacion: string | null
  cantidad: number
  /** Todo en centavos de dólar. */
  valor: number
  costo: number
  ventas: number
  cobrado: number
  resultado: number
}

export interface GrupoCartera {
  nombre: Grupo
  valor: number
  resultado: number
  /** 0 a 100, sobre el valor de los activos. */
  pct: number
  activos: ActivoEnCartera[]
}

export interface Cartera {
  /** Activos + sin reinvertir, en centavos de dólar. */
  valor: number
  puesto: number
  resultado: number
  /** `null` si no se puso nada: no hay contra qué comparar. */
  resultadoPct: number | null
  sinReinvertir: number
  grupos: GrupoCartera[]
  /** El resultado de lo que ya no está, para que la suma cierre. */
  vendidos: { cantidad: number; resultado: number }
  /** Quedan afuera de todo lo anterior: nunca valen cero. */
  sinPrecio: string[]
}

/** La plata que salió del bolsillo y la que quedó de cobros y ventas sin usar. */
function aportes(ops: Operacion[]): { puesto: number; sinReinvertir: number } {
  let puesto = 0
  let disponible = 0
  for (const op of ordenar(ops)) {
    if (op.tipo === 'inicial') puesto += op.usdCentavos - op.cobradoUsdCentavos
    else if (op.tipo === 'cobro' || op.tipo === 'venta') disponible += op.usdCentavos
    else if (op.tipo === 'compra') {
      const usado = Math.min(disponible, op.usdCentavos)
      disponible -= usado
      puesto += op.usdCentavos - usado
    }
  }
  return { puesto, sinReinvertir: disponible }
}

export function calcularCartera(
  ops: Operacion[],
  precios: ReadonlyMap<string, number>,
  mepCentavos: number,
): Cartera {
  const enCartera = tenencias(ops)
  const sinPrecio = [...enCartera.keys()].filter((t) => !precios.has(t)).sort()
  const incluidas = ops.filter((o) => !sinPrecio.includes(o.ticker))

  const porTicker = new Map<string, Operacion[]>()
  for (const op of incluidas) {
    porTicker.set(op.ticker, [...(porTicker.get(op.ticker) ?? []), op])
  }

  const activos: ActivoEnCartera[] = []
  const vendidos = { cantidad: 0, resultado: 0 }
  for (const [ticker, suyas] of porTicker) {
    const total = (...tipos: TipoOperacion[]) =>
      sumar(...suyas.filter((o) => tipos.includes(o.tipo)).map((o) => o.usdCentavos))
    const costo = total('inicial', 'compra')
    const ventas = total('venta')
    const cobrado = total('cobro') + sumar(...suyas.map((o) => o.cobradoUsdCentavos))
    const hay = enCartera.get(ticker)
    if (!hay) {
      vendidos.cantidad += 1
      vendidos.resultado += ventas + cobrado - costo
      continue
    }
    const { cantidad, clase } = hay
    const valor = aDolares(importeEnPesos(cantidad, precios.get(ticker)!, clase), mepCentavos)
    const { nombre, explicacion } = infoDeActivo(ticker, clase)
    activos.push({
      ticker,
      clase,
      nombre,
      explicacion,
      cantidad,
      valor,
      costo,
      ventas,
      cobrado,
      resultado: valor + ventas + cobrado - costo,
    })
  }

  const valorActivos = sumar(...activos.map((a) => a.valor))
  const { puesto, sinReinvertir } = aportes(incluidas)
  const valor = valorActivos + sinReinvertir
  const resultado = valor - puesto

  return {
    valor,
    puesto,
    resultado,
    resultadoPct: puesto > 0 ? (resultado / puesto) * 100 : null,
    sinReinvertir,
    grupos: agrupar(activos, valorActivos),
    vendidos,
    sinPrecio,
  }
}

const porValor = (a: { valor: number }, b: { valor: number }) => b.valor - a.valor

function agrupar(activos: ActivoEnCartera[], total: number): GrupoCartera[] {
  const grupos = new Map<Grupo, ActivoEnCartera[]>()
  for (const a of activos) {
    const { grupo } = infoDeActivo(a.ticker, a.clase)
    grupos.set(grupo, [...(grupos.get(grupo) ?? []), a])
  }
  return [...grupos]
    .map(([nombre, suyos]) => {
      const valor = sumar(...suyos.map((a) => a.valor))
      return {
        nombre,
        valor,
        resultado: sumar(...suyos.map((a) => a.resultado)),
        pct: total > 0 ? (valor / total) * 100 : 0,
        activos: suyos.sort(porValor),
      }
    })
    .sort(porValor)
}

/**
 * Un cedear que cambia de ratio multiplica la cantidad y divide el precio: de
 * un día para otro parece una pérdida enorme. Un precio así no se usa hasta
 * que el usuario diga qué pasó.
 */
export function esSaltoDePrecio(anterior: number, nuevo: number): boolean {
  return nuevo < anterior * 0.6 || nuevo > anterior * 1.7
}

/** Hasta cuántos días después de un pago se pregunta por él. */
const DIAS_DE_AVISO = 45

/**
 * Los bonos en cartera que ya pagaron y no tienen el cobro cargado. Sin ese
 * cobro el bono parece perder plata, porque su precio baja al pagar.
 */
export function cobrosPendientes(
  ops: Operacion[],
  hoy: FechaISO,
): Array<{ ticker: string; fecha: FechaISO }> {
  const avisos: Array<{ ticker: string; fecha: FechaISO }> = []
  const tickers = new Set(ops.filter((o) => o.clase === 'bono').map((o) => o.ticker))
  for (const ticker of tickers) {
    const pago = ultimoPago(ticker, hoy)
    if (!pago || diasEntre(pago, hoy) > DIAS_DE_AVISO) continue
    const suyas = ops.filter((o) => o.ticker === ticker)
    // Lo que se tenía ANTES del pago: comprarlo ese día no da derecho a cobrar.
    const tenia = tenencias(suyas.filter((o) => o.fecha < pago)).has(ticker)
    const cobrado = suyas.some((o) => o.tipo === 'cobro' && o.fecha >= pago)
    if (tenia && !cobrado) avisos.push({ ticker, fecha: pago })
  }
  return avisos
}

function diasEntre(desde: FechaISO, hasta: FechaISO): number {
  return Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000)
}

/** La categoría de los comercios donde se invierte ("Inversion" en el Excel). */
export function esInversion(categoria: string): boolean {
  return /^inversion(es)?$/.test(normalizar(categoria))
}

/**
 * Cuánto se gasta por mes, sin lo que se invierte: el promedio de los últimos
 * meses cerrados que tengan datos. Recibe movimientos + cuotas. No es el
 * promedio de Historial, que incluye la inversión y todos los meses.
 */
export function gastoMensualSinInversion(
  movsConCuotas: MovimientoDetalle[],
  mes: Mes,
  mesesHistorico: number,
): number | null {
  const ventana = new Set(mesesAnteriores(mes, mesesHistorico))
  const cerrados = movsConCuotas.filter((m) => ventana.has(mesDe(m.fecha)))
  const conDatos = new Set(cerrados.map((m) => mesDe(m.fecha))).size
  if (conDatos === 0) return null
  const total = sumar(
    ...cerrados.filter((m) => !esInversion(m.categoria)).map((m) => m.importeCentavos),
  )
  return Math.round(total / conDatos)
}

/** Lo invertido en el mes (solo movimientos reales) contra lo planeado. */
export function inversionDelMes(p: {
  movsReales: MovimientoDetalle[]
  plan: Array<{ mes: Mes; comercioId: string; planeadoCentavos: number }>
  comercios: Array<{ id: string; categoria: string }>
  mes: Mes
}): { invertido: number; planeado: number } {
  const deInversion = new Set(p.comercios.filter((c) => esInversion(c.categoria)).map((c) => c.id))
  return {
    invertido: sumar(
      ...p.movsReales
        .filter((m) => mesDe(m.fecha) === p.mes && esInversion(m.categoria))
        .map((m) => m.importeCentavos),
    ),
    planeado: sumar(
      ...p.plan
        .filter((l) => l.mes === p.mes && deInversion.has(l.comercioId))
        .map((l) => l.planeadoCentavos),
    ),
  }
}

/** `354000` -> `"US$ 3.540"`. Sin centavos: acá todo es aproximado. */
export function formatoUSD(centavos: number, conSigno = false): string {
  const n = Math.round(Math.abs(centavos) / 100)
  const signo = n === 0 ? '' : centavos < 0 ? '−' : conSigno ? '+' : ''
  return `${signo}US$\u00a0${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`
}

/** `2.54` -> `"2,5 meses"`. Menos de un mes se dice en días, que se entiende mejor. */
export function textoMeses(meses: number): string {
  if (meses < 0.95) {
    const dias = Math.round(meses * 30)
    return dias === 1 ? '1 día' : `${dias} días`
  }
  const n = Math.round(meses * 10) / 10
  return n === 1 ? '1 mes' : `${String(n).replace('.', ',')} meses`
}
