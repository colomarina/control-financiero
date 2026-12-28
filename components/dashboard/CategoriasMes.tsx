'use client'

import type { FilaCategoria } from '@/lib/core/categorias'
import { formatoARS } from '@/lib/core/dinero'
import { Monto } from '@/components/ds'
import { Bloque } from '@/components/dashboard/Bloque'
import { cn } from '@/lib/utils'

const GRILLA =
  'grid w-full grid-cols-[6.5rem_minmax(0,1fr)_auto_3rem] items-center gap-space-sm rounded-lg px-space-sm py-1.5 text-left'

function diferencia(f: FilaCategoria): string {
  if (f.diferenciaPct !== null) {
    const pct = Math.round(f.diferenciaPct)
    return `${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct)}%`
  }
  return f.promedio === 0 ? 'Nuevo' : ''
}

function Contenido({ fila, maximo }: { fila: FilaCategoria; maximo: number }) {
  const ancho = (centavos: number) => `${(centavos / maximo) * 100}%`
  return (
    <>
      <span className="text-body-md text-on-surface truncate" title={fila.categoria}>
        {fila.categoria}
      </span>
      {/* La marca blanca es el promedio. Con el ojito puesto las formas quedan:
          sin escala no dicen cuánta plata es. */}
      <span aria-hidden className="relative h-3">
        <span
          className="bg-primary-container absolute inset-y-0 left-0 rounded-r"
          style={{ width: ancho(fila.total) }}
        />
        {fila.promedio !== null && fila.promedio > 0 && (
          <span
            className="bg-on-surface ring-surface-container absolute -inset-y-1 w-0.5 -translate-x-1/2 ring-2"
            style={{ left: ancho(fila.promedio) }}
          />
        )}
      </span>
      <Monto className="min-w-20 text-right">{formatoARS(fila.total)}</Monto>
      <span className="text-body-sm text-on-surface-variant text-right tabular-nums">
        {diferencia(fila)}
      </span>
      {fila.promedio !== null && (
        <span className="sr-only">contra tu promedio de {formatoARS(fila.promedio)}</span>
      )}
    </>
  )
}

/**
 * En qué se va el mes, contra lo habitual a esta altura. Cada fila filtra los
 * movimientos de abajo. La diferencia va en gris y no en semáforo: una
 * categoría no tiene tope, así que gastar más no es "excedido".
 */
export function CategoriasMes({
  filas,
  elegida,
  onElegir,
}: {
  filas: FilaCategoria[]
  elegida: string
  onElegir: (categoria: string) => void
}) {
  const maximo = Math.max(1, ...filas.flatMap((f) => [f.total, f.promedio ?? 0]))
  const compara = filas.some((f) => f.promedio !== null)

  return (
    <Bloque titulo="En qué se va este mes" ver={{ href: '/historial', texto: 'Ver historial' }}>
      <p className="text-body-sm text-on-surface-variant">
        {filas.length === 0
          ? 'Todavía no cargaste nada este mes.'
          : `${compara ? 'La marca blanca es tu promedio a esta altura del mes. ' : ''}Tocá una categoría para ver sus gastos.`}
      </p>
      <ul className="-mx-space-sm flex flex-col">
        {filas.map((f) => (
          <li key={f.esResto ? 'resto' : f.categoria}>
            {f.esResto ? (
              <div className={GRILLA}>
                <Contenido fila={f} maximo={maximo} />
              </div>
            ) : (
              <button
                type="button"
                aria-pressed={elegida === f.categoria}
                onClick={() => onElegir(elegida === f.categoria ? '' : f.categoria)}
                className={cn(
                  GRILLA,
                  'focus-visible:ring-primary transition-colors outline-none focus-visible:ring-2',
                  elegida === f.categoria
                    ? 'bg-primary/10'
                    : 'hover:bg-surface-container-high',
                )}
              >
                <Contenido fila={f} maximo={maximo} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </Bloque>
  )
}
