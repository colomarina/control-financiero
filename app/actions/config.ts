'use server'

import { revalidatePath } from 'next/cache'
import { leerParametros } from '@/lib/schemas/config'
import { guardarConfig } from '@/lib/db/config'

export type EstadoConfig =
  | { ok: true; mensaje: string }
  | { ok: false; error: string }

/** Guarda los parámetros de una sección. Lo que no vino no se toca. */
export async function guardarParametros(formData: FormData): Promise<EstadoConfig> {
  const leido = leerParametros(formData)
  if (!leido.ok) return leido

  try {
    await guardarConfig(leido.datos)
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'No pude guardarlo.' }
  }

  // Los topes y el umbral alimentan el Home, la predicción y los fijos.
  revalidatePath('/', 'layout')
  return { ok: true, mensaje: 'Configuración guardada.' }
}
