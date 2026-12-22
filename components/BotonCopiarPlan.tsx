'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { copiarMesAnterior } from '@/app/actions/presupuesto'
import { Icono } from '@/components/Icono'
import { botonSecundario } from '@/components/ds'
import { cn } from '@/lib/utils'

/**
 * "Copiar el plan de <mes anterior>", en `/presupuesto` cuando el mes está vacío.
 *
 * Es un client component solo para tener dónde avisar: la action devuelve
 * `{ ok, mensaje } | { ok, error }` y acá sale el toast, igual que en
 * `FilaEditable`. El spinner acusa el toque mientras copia.
 */
export function BotonCopiarPlan({ mes, nombreAnterior }: { mes: string; nombreAnterior: string }) {
  const [pending, startTransition] = useTransition()

  function copiar(formData: FormData) {
    startTransition(async () => {
      const r = await copiarMesAnterior(formData)
      if (r?.ok) toast.success(r.mensaje)
      else if (r) toast.error(r.error)
    })
  }

  return (
    <form action={copiar}>
      <input type="hidden" name="mes" value={mes} />
      <button
        type="submit"
        disabled={pending}
        className={cn(botonSecundario, 'gap-space-sm flex items-center justify-center')}
      >
        {pending && <Icono nombre="progress_activity" className="animate-spin text-[20px]" />}
        Copiar el plan de {nombreAnterior}
      </button>
    </form>
  )
}
