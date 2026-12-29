'use client'

import { useState } from 'react'
import Form from 'next/form'
import { useFormStatus } from 'react-dom'
import { CampoSelect, type OpcionSelect } from '@/components/CampoSelect'
import { CampoImporte } from '@/components/CampoImporte'
import { Card, botonPrimario, etiqueta } from '@/components/ds'
import { Icono } from '@/components/Icono'
import { desdeTexto, estaVacio, mostrar } from '@/lib/core/keypad'

function BotonSimular({ vacio }: { vacio: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending || vacio} className={botonPrimario}>
      <Icono nombre={pending ? 'progress_activity' : 'calculate'} className={pending ? 'animate-spin text-[20px]' : 'text-[20px]'} />
      {pending ? 'Calculando…' : 'Simular'}
    </button>
  )
}

/**
 * El formulario del simulador. Es un GET (`next/form`): los datos viajan en la
 * URL y la página los calcula en el server, como cualquier otra lectura. No
 * guarda nada.
 */
export function FormSimulador({
  monto,
  medio,
  comercio,
  medios,
  comercios,
}: {
  monto: string
  medio: string
  comercio: string
  medios: OpcionSelect[]
  comercios: OpcionSelect[]
}) {
  const [importe, setImporte] = useState(() => desdeTexto(monto))

  return (
    <Card>
      <Form action="/simular" className="gap-space-md flex flex-col">
        <div className="gap-space-xs flex flex-col">
          <span className={etiqueta}>¿Cuánto?</span>
          {/* El mismo campo que Cargar: pone los puntos de miles solo. */}
          <CampoImporte
            valor={importe}
            onChange={setImporte}
            autoFocus={monto === ''}
            enviaConEnter
          />
          <input type="hidden" name="monto" value={mostrar(importe)} />
        </div>

        <div className="gap-space-xs flex flex-col">
          <span className={etiqueta}>¿Con qué?</span>
          <CampoSelect name="medio" titulo="Con qué" defaultValue={medio} opciones={medios} />
        </div>

        <div className="gap-space-xs flex flex-col">
          <span className={etiqueta}>¿Dónde? (opcional)</span>
          <CampoSelect
            name="comercio"
            titulo="Comercio"
            vacio="Sin comercio"
            defaultValue={comercio}
            opciones={comercios}
          />
        </div>

        <BotonSimular vacio={estaVacio(importe)} />
      </Form>
    </Card>
  )
}
