'use client'

import { useTransition, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { guardarParametros } from '@/app/actions/config'
import type { Config } from '@/lib/db/config'
import { formatoCorto, importeParaCampo, parsearImporte } from '@/lib/core/dinero'
import { campo, botonSecundario, etiqueta } from '@/components/ds'
import { Seccion } from '@/components/Seccion'

/** Un campo con su ayuda debajo. Con `importe` es plata, con puntos de miles. */
function Campo({
  id,
  rotulo,
  ayuda,
  importe,
  ...props
}: {
  id: string
  rotulo: string
  ayuda?: string
  /** El valor inicial, en centavos. */
  importe?: number
} & React.ComponentProps<'input'>) {
  const plata: React.ComponentProps<'input'> =
    importe === undefined
      ? {}
      : {
          inputMode: 'decimal',
          defaultValue: importeParaCampo(importe),
          // Al salir del campo pone los puntos, para poder contar los ceros.
          onBlur: (e) => {
            const centavos = parsearImporte(e.target.value)
            if (centavos !== null) e.target.value = importeParaCampo(centavos)
          },
        }

  return (
    <div className="gap-space-xs flex flex-col">
      <label htmlFor={id} className={etiqueta}>
        {rotulo}
      </label>
      <input id={id} name={id} className={`${campo} tabular-nums`} {...plata} {...props} />
      {ayuda && <p className="text-body-sm text-on-surface-variant">{ayuda}</p>}
    </div>
  )
}

/**
 * Una sección con su propio formulario y su Guardar. Manda solo sus campos, y
 * `leerParametros` guarda solo los que llegan: las otras secciones no se tocan.
 */
function SeccionParametros({
  titulo,
  contador,
  children,
}: {
  titulo: string
  /** El valor a la vista con la sección cerrada. */
  contador: string
  children: ReactNode
}) {
  const [pendiente, startTransition] = useTransition()

  // `onSubmit` y no `action`: con `action` React resetea el formulario al
  // terminar, y si algo falla se perdería lo tipeado.
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const datos = new FormData(e.currentTarget)
    startTransition(async () => {
      const r = await guardarParametros(datos)
      if (r.ok) toast.success(r.mensaje)
      else toast.error(r.error)
    })
  }

  return (
    <Seccion titulo={titulo} contador={contador}>
      <form onSubmit={enviar} className="gap-space-md flex flex-col">
        {children}
        <button
          type="submit"
          disabled={pendiente}
          className={`${botonSecundario} disabled:opacity-40`}
        >
          {pendiente ? 'Guardando…' : 'Guardar'}
        </button>
      </form>
    </Seccion>
  )
}

export function FormConfig({ config }: { config: Config }) {
  return (
    <>
      <SeccionParametros
        titulo="Topes del mes"
        contador={`${formatoCorto(config.topeTarjetaCentavos)} y ${formatoCorto(config.topeEfectivoCentavos)}`}
      >
        <Campo
          id="topeTarjeta"
          rotulo="Tope tarjeta"
          importe={config.topeTarjetaCentavos}
          ayuda="Suma tarjeta de crédito, tarjeta de débito y débito automático."
        />

        <Campo
          id="topeEfectivo"
          rotulo="Tope efectivo y transferencias"
          importe={config.topeEfectivoCentavos}
          ayuda="Suma efectivo y transferencias."
        />

        <Campo
          id="umbralCercaPct"
          rotulo="Umbral del semáforo (%)"
          type="number"
          min={1}
          max={100}
          defaultValue={config.umbralCercaPct}
          ayuda="A partir de qué % del tope la barra pasa a ámbar. En el Excel convivían 80, 85 y 90; acá es uno solo."
        />
      </SeccionParametros>

      <SeccionParametros
        titulo="Meta de consumo con tarjeta"
        contador={config.metaMinimoCentavos > 0 ? formatoCorto(config.metaMinimoCentavos) : 'sin meta'}
      >
        <p className="text-body-sm text-on-surface-variant">
          El mínimo que el banco pide consumir por resumen para bonificar la cuenta. Suman
          las tarjetas marcadas en Tarjetas. No es para gastar más: es para elegir con qué
          tarjeta pagás. En 0 no se muestra.
        </p>

        <Campo
          id="metaMinimo"
          rotulo="Mínimo del resumen"
          importe={config.metaMinimoCentavos}
        />

        <div className="gap-space-sm grid grid-cols-2">
          <Campo
            id="metaColchon"
            rotulo="Colchón"
            importe={config.metaColchonCentavos}
            ayuda="Se suma al mínimo, por las dudas."
          />
          <Campo
            id="metaDiaCierre"
            rotulo="Cierre aprox. (día)"
            type="number"
            min={1}
            max={31}
            defaultValue={config.metaDiaCierre}
            ayuda="El más temprano en que suele cerrar."
          />
        </div>
      </SeccionParametros>

      <SeccionParametros
        titulo="Predicción"
        contador={`${config.mesesHistorico} ${config.mesesHistorico === 1 ? 'mes' : 'meses'}`}
      >
        <Campo
          id="mesesHistorico"
          rotulo="Meses de histórico"
          type="number"
          min={1}
          max={24}
          defaultValue={config.mesesHistorico}
          ayuda="Cuántos meses cerrados mira el promedio que se usa al arranque del mes."
        />
      </SeccionParametros>

      <SeccionParametros
        titulo="Contexto"
        contador={`Objetivo ${formatoCorto(config.objetivoGastoMensualCentavos)}`}
      >
        <Campo
          id="sueldo"
          rotulo="Sueldo mensual"
          importe={config.sueldoCentavos}
        />

        <Campo
          id="objetivoGasto"
          rotulo="Objetivo mensual de gasto"
          importe={config.objetivoGastoMensualCentavos}
        />

        <div className="gap-space-sm grid grid-cols-2">
          <Campo
            id="objetivoAhorroUsd"
            rotulo="Ahorro USD / mes"
            type="number"
            min={0}
            defaultValue={config.objetivoAhorroUsd}
          />
          <Campo
            id="cotizacionUsd"
            rotulo="Cotización USD"
            importe={config.cotizacionUsdCentavos}
          />
        </div>
      </SeccionParametros>
    </>
  )
}
