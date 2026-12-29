'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { resolverSalto } from '@/app/actions/inversiones'
import type { ClaseActivo } from '@/lib/schemas/operacion'
import { Card, botonSecundario, campo } from '@/components/ds'
import { cn } from '@/lib/utils'

/** Un precio que saltó como un cambio de ratio: hasta que se responde, no se usa. */
export function AvisoSalto({ ticker, clase, cantidad }: { ticker: string; clase: ClaseActivo; cantidad: number }) {
  const [cambiando, setCambiando] = useState(false)
  const [pendiente, startTransition] = useTransition()

  function enviar(formData: FormData) {
    formData.set('ticker', ticker)
    formData.set('clase', clase)
    startTransition(async () => {
      const r = await resolverSalto(formData)
      if (r.ok) toast.success(r.mensaje)
      else toast.error(r.error)
    })
  }

  return (
    <Card destacada>
      <p className="text-body-md text-on-surface">
        El precio de {ticker} cambió mucho de golpe. Puede que ahora tengas otra cantidad: fijate en
        tu broker. Mientras tanto uso el precio anterior.
      </p>
      {cambiando ? (
        <form action={enviar} className="gap-space-sm flex">
          <input
            name="cantidad"
            inputMode="numeric"
            autoFocus
            required
            aria-label={`Cantidad nueva de ${ticker}`}
            placeholder={`Antes: ${cantidad}`}
            className={cn(campo, 'tabular-nums')}
          />
          <button type="submit" disabled={pendiente} className={cn(botonSecundario, 'min-h-11 shrink-0')}>
            Guardar
          </button>
        </form>
      ) : (
        <div className="gap-space-sm flex flex-wrap">
          <button type="button" onClick={() => setCambiando(true)} className={cn(botonSecundario, 'min-h-11')}>
            Cambió la cantidad
          </button>
          <button
            type="button"
            disabled={pendiente}
            onClick={() => enviar(new FormData())}
            className={cn(botonSecundario, 'min-h-11')}
          >
            El precio es correcto
          </button>
        </div>
      )}
    </Card>
  )
}
