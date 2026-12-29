import { formatoARS, importeParaCampo } from '@/lib/core/dinero'
import type { FilaPresupuesto as Fila, EstadoPresupuesto } from '@/lib/core/presupuesto'
import { porcentajeUsado as porcentajeTexto } from '@/lib/core/topes'
import { guardarLineaDirecto, quitarLineaDirecto } from '@/app/actions/presupuesto'
import { AccesoCierre } from '@/components/AccesoCierre'
import { FilaEditable } from '@/components/FilaEditable'
import { Barra, Monto, campo, etiqueta, type Semaforo } from '@/components/ds'

/** El semáforo del design system aplicado al estado de una línea del plan. */
const TONO: Record<EstadoPresupuesto, Semaforo> = {
  ok: 'ok',
  'al-limite': 'atencion',
  excedido: 'mal',
  'sin-plan': 'neutro',
  completo: 'ok',
}

/**
 * Una línea del plan del mes. Toda la fila —nombre, lo que queda, la barra—
 * es el `summary` de una `FilaEditable`; el lápiz de la derecha es la pista
 * de que se abre, igual que en el checklist de fijos y en el catálogo.
 */
export function FilaPresupuesto({
  fila,
  mes,
  cerrable = false,
}: {
  fila: Fila
  mes: string
  /** El mes ya se puede cerrar: la fila ofrece "Ya lo gasté" si le queda plata. */
  cerrable?: boolean
}) {
  const { comercioId, comercio, planeado, real, diferencia, porcentajeUsado, estado } = fila
  const tono = TONO[estado]

  return (
    <FilaEditable
      accion={guardarLineaDirecto}
      quitar={{ accion: quitarLineaDirecto, texto: 'Quitar del plan' }}
      pie={
        cerrable && diferencia > 0 ? (
          <AccesoCierre
            href={`/presupuesto/cerrar?mes=${mes}&comercio=${comercioId}`}
            icono="payments"
            titulo="Ya lo gasté"
            detalle={`Cargar los ${formatoARS(diferencia)} que quedan`}
            enCard
          />
        ) : undefined
      }
      resumen={
        estado === 'completo' ? (
          // Ya no pide nada: una línea, sin una barra llena que compita con lo
          // que todavía tiene plata por gastar.
          <div className="py-space-sm pl-space-sm gap-space-sm flex min-h-11 items-center justify-between">
            <p className="text-body-md text-on-surface truncate">{comercio}</p>
            <p className="text-body-sm text-on-surface-variant shrink-0 tabular-nums">
              {formatoARS(real)} · <span className="text-primary">Listo ✓</span>
            </p>
          </div>
        ) : (
          <div className="py-space-sm pl-space-sm gap-space-sm flex flex-col">
            <div className="gap-space-sm flex items-baseline justify-between">
              <p className="text-body-md text-on-surface truncate">{comercio}</p>
              <Monto tono={tono} className="text-body-sm shrink-0">
                {estado === 'sin-plan'
                  ? 'Sin plan'
                  : diferencia >= 0
                    ? `Quedan ${formatoARS(diferencia)}`
                    : `Te pasaste ${formatoARS(-diferencia)}`}
              </Monto>
            </div>

            <p className="text-body-sm text-on-surface-variant tabular-nums">
              {formatoARS(real)} de {formatoARS(planeado)}
              {planeado > 0 && ` · ${porcentajeTexto(real, planeado)}%`}
            </p>

            <Barra
              porcentaje={porcentajeUsado}
              tono={tono}
              etiqueta={`${comercio}: ${Math.round(porcentajeUsado)}% del plan`}
            />
          </div>
        )
      }
    >
      <input type="hidden" name="mes" value={mes} />
      <input type="hidden" name="comercioId" value={comercioId} />

      <div className="gap-space-xs flex flex-col">
        <label htmlFor={`plan-${comercioId}`} className={etiqueta}>
          Presupuesto del mes
        </label>
        <input
          id={`plan-${comercioId}`}
          name="planeado"
          inputMode="decimal"
          defaultValue={importeParaCampo(planeado)}
          className={`${campo} tabular-nums`}
        />
      </div>
    </FilaEditable>
  )
}
