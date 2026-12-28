'use client'

import { useFormStatus } from 'react-dom'
import { cerrarSesion } from '@/app/actions/auth'
import { Icono } from '@/components/Icono'
import { cn } from '@/lib/utils'

function Boton({ className }: { className: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={className}>
      <Icono
        nombre={pending ? 'progress_activity' : 'logout'}
        className={cn('text-[20px]', pending && 'animate-spin')}
      />
      {pending ? 'Saliendo…' : 'Cerrar sesión'}
    </button>
  )
}

/**
 * Cerrar sesión es un form (la action borra la cookie) y acusa con su propio
 * spinner. Lo comparten el menú del encabezado y la barra lateral; cada uno
 * pasa el estilo de sus opciones.
 */
export function BotonSalir({ className }: { className: string }) {
  return (
    <form action={cerrarSesion}>
      <Boton className={className} />
    </form>
  )
}
