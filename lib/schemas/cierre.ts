import { z } from 'zod'
import { formaPagoSchema } from './movimiento'

export const mesCierreSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'El mes va como AAAA-MM')

/** Un gasto del cierre: lo que se carga de una línea del plan. */
export const gastoCierreSchema = z.object({
  /**
   * El id con el que se va a guardar. Nace al abrir la pantalla: si el mismo
   * envío llega dos veces, la clave primaria impide el duplicado.
   */
  id: z.uuid(),
  comercioId: z.uuid('Elegí un comercio'),
  importeCentavos: z.int().positive('El monto tiene que ser mayor a cero'),
  formaPago: formaPagoSchema,
  tarjetaId: z.uuid('Elegí una tarjeta').nullable(),
})

export type GastoCierre = z.infer<typeof gastoCierreSchema>

export const cierreSchema = z.object({
  mes: mesCierreSchema,
  gastos: z.array(gastoCierreSchema).min(1, 'Marcá al menos una línea').max(100),
})

/** Los movimientos que creó un cierre, para deshacerlo entero. */
export const idsCierreSchema = z.array(z.uuid()).min(1).max(100)
