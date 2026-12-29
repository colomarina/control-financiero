import { formatoARS, formatoEstimado } from '@/lib/core/dinero'
import type { ResumenTope, EstadoTope } from '@/lib/core/topes'
import type { LineaTarjeta } from '@/lib/core/tarjetas'
import { Badge, Barra, ConMontos, Monto, type Semaforo } from '@/components/ds'
import { CardPlegable } from '@/components/CardPlegable'
import { LogoRed } from '@/components/LogoRed'
import { Icono } from '@/components/Icono'

/** El semáforo del design system aplicado al estado de un tope. */
export const TONO_TOPE: Record<EstadoTope, Semaforo> = {
  ok: 'ok',
  cerca: 'atencion',
  excedido: 'mal',
}

export const LEYENDA_TOPE: Record<EstadoTope, string> = {
  ok: 'Vas bien',
  cerca: 'Cerca',
  excedido: 'Excedido',
}

/**
 * Una de las dos barras del Home: cuánto llevás contra el tope del mes.
 *
 * Cerrada: lo gastado contra el tope y la barra. Abierta: cuánto queda,
 * cuánto se puede gastar por día y, si se pasa `desglose`, cuánto va en cada
 * tarjeta.
 */
export function BarraTope({
  titulo,
  resumen,
  porDia = null,
  desglose = [],
}: {
  titulo: string
  resumen: ResumenTope
  /** Cuánto se puede gastar por día hasta fin de mes (centavos). */
  porDia?: number | null
  /** Cuánto va en cada tarjeta (`gastoPorTarjeta`). */
  desglose?: LineaTarjeta[]
}) {
  const { gastado, tope, restante, estado, porcentajeBarra, porcentajeUsado } = resumen
  const sinTope = tope <= 0
  const tono = TONO_TOPE[estado]

  return (
    <CardPlegable
      titulo={titulo}
      badge={!sinTope && <Badge tono={tono}>{LEYENDA_TOPE[estado]}</Badge>}
      resumen={
        <>
          <p className="gap-space-xs text-body-sm text-on-surface-variant flex items-baseline">
            <Monto tono={sinTope ? 'neutro' : tono} className="text-headline-md">
              {formatoARS(gastado)}
            </Monto>
            {!sinTope && <ConMontos>{`de ${formatoARS(tope)}`}</ConMontos>}
          </p>
          {!sinTope && (
            <Barra
              porcentaje={porcentajeBarra}
              tono={tono}
              etiqueta={`${titulo}: ${porcentajeUsado}% del tope`}
            />
          )}
        </>
      }
    >
      {sinTope ? (
        <p className="text-body-sm text-on-surface-variant">Sin tope configurado.</p>
      ) : (
        <>
          <p className="text-body-sm text-on-surface-variant">
            <ConMontos>
              {restante >= 0
                ? `Quedan ${formatoARS(restante)} · ${porcentajeUsado}% usado`
                : `Te pasaste ${formatoARS(-restante)} · ${porcentajeUsado}% del tope`}
            </ConMontos>
          </p>
          {porDia != null && estado !== 'excedido' && (
            <p className="text-body-sm text-on-surface-variant">
              <ConMontos>{`Podés gastar ${formatoEstimado(porDia)} por día`}</ConMontos>
            </p>
          )}
        </>
      )}
      {desglose.length > 0 && (
        <ul className="gap-space-xs border-outline-variant pt-space-sm flex flex-col border-t">
          {desglose.map((l) => (
            <li
              key={l.nombre}
              className="gap-space-sm text-body-sm text-on-surface-variant flex items-center justify-between"
            >
              <span className="gap-space-sm flex min-w-0 items-center">
                {/* Mismo ancho con o sin logo, para que los nombres alineen. */}
                {l.red ? (
                  <LogoRed red={l.red} ancho={32} />
                ) : (
                  <span className="grid w-8 shrink-0 place-items-center">
                    <Icono nombre="credit_card" className="text-[20px]" />
                  </span>
                )}
                <span className="truncate">{l.nombre}</span>
              </span>
              <Monto className="text-body-sm shrink-0">{formatoARS(l.total)}</Monto>
            </li>
          ))}
        </ul>
      )}
    </CardPlegable>
  )
}
