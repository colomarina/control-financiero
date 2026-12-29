import { z } from 'zod'

/** Qué pasó: ver `docs/superpowers/specs/2026-12-29-inversiones-design.md`. */
export const TIPOS_OPERACION = ['inicial', 'compra', 'venta', 'cobro', 'ajuste'] as const
export type TipoOperacion = (typeof TIPOS_OPERACION)[number]

/** La clase decide de qué lista sale el precio y si cotiza cada 100 nominales. */
export const CLASES_ACTIVO = ['accion', 'cedear', 'bono'] as const
export type ClaseActivo = (typeof CLASES_ACTIVO)[number]

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha no es válida')

export const operacionSchema = z.object({
  id: z.uuid(),
  tipo: z.enum(TIPOS_OPERACION),
  ticker: z.string().regex(/^[A-Z0-9.]{1,12}$/, 'Elegí un activo'),
  clase: z.enum(CLASES_ACTIVO),
  fecha,
  /** Unidades (nominales en un bono). En un `ajuste` es la cantidad nueva; en un `cobro`, 0. */
  cantidad: z.int().nonnegative(),
  /** Lo que costó o lo que entró, en centavos de dólar MEP de esa fecha. */
  usdCentavos: z.int().nonnegative(),
  /** Lo mismo en centavos de peso, si se cargó en pesos. */
  arsCentavos: z.int().nonnegative().nullable(),
  /** El MEP con que se convirtió, en centavos de peso por dólar. */
  mepCentavos: z.int().positive().nullable(),
  /** El precio lo puso la app y nadie lo corrigió. */
  aproximado: z.boolean(),
  /** Solo en un `inicial`: lo que el activo ya había pagado hasta ese día. */
  cobradoUsdCentavos: z.int().nonnegative(),
})

export type Operacion = z.infer<typeof operacionSchema>
export type NuevaOperacion = Omit<Operacion, 'id'>

/** El último precio conocido de un activo (o del MEP), en centavos de peso. */
export interface Cotizacion {
  ticker: string
  fecha: string
  precioCentavos: number
  /** Instante de la consulta, ISO. */
  consultadoEn: string
}

/** El ticker reservado con que se guarda el dólar MEP. */
export const TICKER_MEP = 'MEP'
