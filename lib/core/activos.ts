/**
 * Qué es cada activo, dicho simple. Es un catálogo general de lo más común del
 * mercado argentino, no la lista de lo que hay en cartera. Las explicaciones
 * dicen qué es, nunca si conviene.
 */
import type { ClaseActivo } from '@/lib/schemas/operacion'
import type { FechaISO } from './fechas'
import { normalizar } from './filtros'

export type Grupo =
  | 'Fondos del exterior'
  | 'Empresas del exterior'
  | 'Empresas argentinas'
  | 'Bonos argentinos'

interface Info {
  nombre: string
  explicacion: string
  grupo: Grupo
  /** Días en que paga un bono, `"MM-DD"`. Solo los confirmados en una fuente. */
  pagos?: string[]
}

const fondo = (nombre: string, explicacion: string): Info => ({ nombre, explicacion, grupo: 'Fondos del exterior' })
const afuera = (nombre: string, explicacion: string): Info => ({ nombre, explicacion, grupo: 'Empresas del exterior' })
const local = (nombre: string, explicacion: string): Info => ({ nombre, explicacion, grupo: 'Empresas argentinas' })
const bono = (nombre: string, explicacion: string, pagos?: string[]): Info => ({
  nombre,
  explicacion,
  grupo: 'Bonos argentinos',
  pagos,
})

const EN_DOLARES = 'Le prestaste plata al Estado: te la devuelve en partes, en dólares y con intereses'
const CON_INFLACION = 'Le prestaste plata al Estado: te la devuelve en pesos, ajustada por inflación'
const ENERO_JULIO = ['01-09', '07-09']

const CATALOGO: Record<string, Info> = {
  SPY: fondo('S&P 500', 'Las 500 empresas más grandes de Estados Unidos, en una sola compra'),
  QQQ: fondo('Nasdaq 100', '100 empresas grandes de Estados Unidos, sobre todo de tecnología'),
  DIA: fondo('Dow Jones', '30 empresas grandes y tradicionales de Estados Unidos'),
  IWM: fondo('Russell 2000', '2.000 empresas chicas de Estados Unidos'),
  EEM: fondo('Países emergentes', 'Empresas de China, India, Brasil y otros países emergentes'),
  EWZ: fondo('Brasil', 'Las empresas más grandes de Brasil'),
  SMH: fondo('Semiconductores', 'Las empresas que diseñan y fabrican chips'),
  XLE: fondo('Energía', 'Petroleras y empresas de energía de Estados Unidos'),
  XLF: fondo('Bancos', 'Bancos y financieras de Estados Unidos'),
  GLD: fondo('Oro', 'Sigue el precio del oro'),

  AAPL: afuera('Apple', 'iPhone, Mac y los servicios que se usan en ellos'),
  MSFT: afuera('Microsoft', 'Windows, Office y servidores para otras empresas'),
  GOOGL: afuera('Google', 'El buscador, YouTube y la publicidad que muestran'),
  AMZN: afuera('Amazon', 'La tienda online, y los servidores que usan otras empresas'),
  META: afuera('Meta', 'Instagram, WhatsApp y Facebook; vive de la publicidad'),
  NVDA: afuera('Nvidia', 'Diseña los chips que se usan para inteligencia artificial'),
  AMD: afuera('AMD', 'Diseña chips para computadoras, consolas y servidores'),
  TSLA: afuera('Tesla', 'Autos eléctricos y baterías'),
  NFLX: afuera('Netflix', 'Series y películas por suscripción'),
  MELI: afuera('Mercado Libre', 'La tienda online y Mercado Pago, en toda la región'),
  KO: afuera('Coca-Cola', 'Gaseosas, aguas y jugos en casi todo el mundo'),
  PEP: afuera('PepsiCo', 'Gaseosas y snacks'),
  MCD: afuera('McDonald’s', 'La cadena de hamburguesas; cobra alquiler y regalías de sus locales'),
  WMT: afuera('Walmart', 'La cadena de supermercados más grande del mundo'),
  JNJ: afuera('Johnson & Johnson', 'Medicamentos y equipos médicos'),
  PG: afuera('Procter & Gamble', 'Productos de limpieza e higiene de todos los días'),
  JPM: afuera('JPMorgan', 'El banco más grande de Estados Unidos'),
  BAC: afuera('Bank of America', 'Uno de los bancos más grandes de Estados Unidos'),
  V: afuera('Visa', 'Cobra una comisión por cada pago con sus tarjetas'),
  BRKB: afuera('Berkshire Hathaway', 'El grupo que armó Warren Buffett: seguros, trenes y acciones'),
  XOM: afuera('Exxon Mobil', 'Una de las petroleras más grandes del mundo'),
  DISN: afuera('Disney', 'Películas, parques y streaming'),
  VIST: afuera('Vista', 'Petróleo y gas en Vaca Muerta; cotiza en Estados Unidos'),

  YPFD: local('YPF', 'La petrolera más grande de Argentina'),
  GGAL: local('Grupo Galicia', 'El dueño del Banco Galicia'),
  BMA: local('Banco Macro', 'Uno de los bancos privados más grandes de Argentina'),
  PAMP: local('Pampa Energía', 'Genera electricidad y produce gas y petróleo'),
  TGSU2: local('Transportadora de Gas del Sur', 'Los gasoductos del sur del país'),
  CEPU: local('Central Puerto', 'Genera electricidad para la red'),
  TXAR: local('Ternium Argentina', 'Fabrica acero'),
  ALUA: local('Aluar', 'Fabrica aluminio'),
  LOMA: local('Loma Negra', 'Fabrica cemento'),

  AL30: bono('Bono en dólares 2030', EN_DOLARES, ENERO_JULIO),
  GD30: bono('Bono en dólares 2030', EN_DOLARES, ENERO_JULIO),
  AL35: bono('Bono en dólares 2035', EN_DOLARES, ENERO_JULIO),
  GD35: bono('Bono en dólares 2035', EN_DOLARES, ENERO_JULIO),
  GD38: bono('Bono en dólares 2038', EN_DOLARES, ENERO_JULIO),
  AL41: bono('Bono en dólares 2041', EN_DOLARES, ENERO_JULIO),
  GD41: bono('Bono en dólares 2041', EN_DOLARES, ENERO_JULIO),
  DICP: bono('Discount en pesos 2033', CON_INFLACION, ['06-30', '12-31']),
  PARP: bono('Par en pesos 2038', CON_INFLACION),
}

const GRUPO_POR_CLASE: Record<ClaseActivo, Grupo> = {
  accion: 'Empresas argentinas',
  cedear: 'Empresas del exterior',
  bono: 'Bonos argentinos',
}

/** Un activo fuera del catálogo funciona igual: sin explicación y con el grupo de su clase. */
export function infoDeActivo(
  ticker: string,
  clase: ClaseActivo,
): { nombre: string; explicacion: string | null; grupo: Grupo } {
  const info = CATALOGO[ticker]
  return info
    ? { nombre: info.nombre, explicacion: info.explicacion, grupo: info.grupo }
    : { nombre: ticker, explicacion: null, grupo: GRUPO_POR_CLASE[clase] }
}

/** El último pago de un bono hasta `hoy` inclusive, o `null` si no se conocen sus fechas. */
export function ultimoPago(ticker: string, hoy: FechaISO): FechaISO | null {
  const pagos = CATALOGO[ticker]?.pagos
  if (!pagos) return null
  const anio = Number(hoy.slice(0, 4))
  return (
    [anio - 1, anio]
      .flatMap((a) => pagos.map((p) => `${a}-${p}`))
      .filter((f) => f <= hoy)
      .sort()
      .at(-1) ?? null
  )
}

export interface OpcionActivo {
  ticker: string
  clase: ClaseActivo
  nombre: string
}

/**
 * Los activos que coinciden con lo tipeado, por ticker o por nombre. Primero
 * el ticker exacto, después los que empiezan igual y al final los que lo
 * contienen en el nombre.
 */
export function buscarActivos(opciones: OpcionActivo[], texto: string, max = 6): OpcionActivo[] {
  const q = normalizar(texto)
  if (q === '') return []
  const puntaje = (o: OpcionActivo): number => {
    const ticker = normalizar(o.ticker)
    const nombre = normalizar(o.nombre)
    if (ticker === q) return 0
    if (nombre.startsWith(q) && nombre !== ticker) return 1
    if (ticker.startsWith(q)) return 2
    return nombre.includes(q) ? 3 : 9
  }
  return opciones
    .map((o) => ({ o, p: puntaje(o) }))
    .filter((x) => x.p < 9)
    .sort((a, b) => a.p - b.p || a.o.ticker.length - b.o.ticker.length || a.o.ticker.localeCompare(b.o.ticker))
    .slice(0, max)
    .map((x) => x.o)
}
