import { z } from 'zod'
import { parsearImporte } from '@/lib/core/dinero'

const schema = z
  .object({
    topeTarjetaCentavos: z.int().nonnegative(),
    topeEfectivoCentavos: z.int().nonnegative(),
    sueldoCentavos: z.int().nonnegative(),
    objetivoGastoMensualCentavos: z.int().nonnegative(),
    cotizacionUsdCentavos: z.int().nonnegative(),
    objetivoAhorroUsd: z.coerce
      .number()
      .int('El ahorro en USD tiene que ser un número entero')
      .nonnegative('El ahorro en USD no puede ser negativo'),
    umbralCercaPct: z.coerce
      .number()
      .int()
      .min(1, 'El umbral va entre 1 y 100')
      .max(100, 'El umbral va entre 1 y 100'),
    mesesHistorico: z.coerce
      .number()
      .int()
      .min(1, 'El histórico va entre 1 y 24 meses')
      .max(24, 'El histórico va entre 1 y 24 meses'),
    metaMinimoCentavos: z.int().nonnegative(),
    metaColchonCentavos: z.int().nonnegative(),
    metaDiaCierre: z.coerce
      .number()
      .int()
      .min(1, 'El día de cierre va entre 1 y 31')
      .max(31, 'El día de cierre va entre 1 y 31'),
  })
  // Parcial: cada sección de Configuración guarda lo suyo.
  .partial()

export type Parametros = z.infer<typeof schema>

/** Los campos que llegan como plata: nombre en el form, clave y cómo se llama. */
const CAMPOS_PLATA = [
  ['topeTarjeta', 'topeTarjetaCentavos', 'Tope tarjeta'],
  ['topeEfectivo', 'topeEfectivoCentavos', 'Tope efectivo y transferencias'],
  ['sueldo', 'sueldoCentavos', 'Sueldo mensual'],
  ['objetivoGasto', 'objetivoGastoMensualCentavos', 'Objetivo mensual de gasto'],
  ['cotizacionUsd', 'cotizacionUsdCentavos', 'Cotización USD'],
  ['metaMinimo', 'metaMinimoCentavos', 'Mínimo del resumen'],
  ['metaColchon', 'metaColchonCentavos', 'Colchón'],
] as const

const CAMPOS_NUMERO = [
  'objetivoAhorroUsd',
  'umbralCercaPct',
  'mesesHistorico',
  'metaDiaCierre',
] as const

/**
 * Lee los parámetros que vinieron en el formulario **y ninguno más**. Cada
 * sección manda solo sus campos, así que un campo ausente tiene que quedar
 * afuera del resultado: leerlo como 0 borraría lo que guardó otra sección.
 */
export function leerParametros(
  formData: FormData,
): { ok: true; datos: Parametros } | { ok: false; error: string } {
  const crudos: Record<string, unknown> = {}

  for (const [campo, clave, rotulo] of CAMPOS_PLATA) {
    if (!formData.has(campo)) continue
    const texto = String(formData.get(campo)).trim()
    const centavos = texto === '' ? 0 : parsearImporte(texto)
    if (centavos === null) return { ok: false, error: `"${rotulo}" no es un número válido.` }
    if (centavos < 0) return { ok: false, error: 'Los importes no pueden ser negativos.' }
    crudos[clave] = centavos
  }

  for (const campo of CAMPOS_NUMERO) {
    if (formData.has(campo)) crudos[campo] = formData.get(campo)
  }

  if (Object.keys(crudos).length === 0) return { ok: false, error: 'No hay nada para guardar.' }

  const parsed = schema.safeParse(crudos)
  return parsed.success
    ? { ok: true, datos: parsed.data }
    : { ok: false, error: parsed.error.issues[0].message }
}
