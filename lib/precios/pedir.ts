import 'server-only'
import type { z } from 'zod'

/** Cuánto se espera a una fuente antes de seguir con el último precio guardado. */
const LIMITE_MS = 4000

/**
 * Pide un JSON a una fuente pública y lo valida. Devuelve `null` si no
 * responde o si cambió de forma: la pantalla sigue con lo guardado. A la
 * fuente solo viaja la URL, sin datos del usuario.
 */
export async function pedir<T>(url: string, esquema: z.ZodType<T>, segundos = 0): Promise<T | null> {
  try {
    const r = await fetch(url, {
      signal: AbortSignal.timeout(LIMITE_MS),
      ...(segundos > 0 ? { next: { revalidate: segundos } } : { cache: 'no-store' as const }),
    })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return esquema.parse(await r.json())
  } catch (e) {
    console.error('[precios]', url, e instanceof Error ? e.message.slice(0, 200) : e)
    return null
  }
}
