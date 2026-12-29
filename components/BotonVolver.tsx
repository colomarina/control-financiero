'use client'

import { useRouter } from 'next/navigation'
import { Icono } from '@/components/Icono'

/**
 * La salida de una pantalla de tarea, que no tiene bottom-nav. Vuelve a donde
 * estabas: a un gasto se llega desde Este mes o desde el Historial. Si la
 * pantalla se abrió directo y no hay a dónde volver, va a Este mes.
 */
export function BotonVolver() {
  const router = useRouter()
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}
      className="text-body-md text-on-surface-variant hover:text-on-surface active:text-primary focus-visible:ring-primary -ml-1 flex min-h-11 items-center rounded-lg pr-2 outline-none focus-visible:ring-2"
    >
      <Icono nombre="chevron_left" className="text-[20px]" />
      Volver
    </button>
  )
}
