import type { EstadoMeta, Meta } from '@/lib/core/meta'
import { formatoARS, porcentaje } from '@/lib/core/dinero'
import { Barra, Badge, Card, ConMontos, Monto, type Semaforo } from '@/components/ds'
import { CardPlegable } from '@/components/CardPlegable'

/**
 * El semáforo de la meta. Rojo solo para "cierra y no llegás": es el único
 * caso en que se pierde la bonificación si no se hace algo ya.
 */
const TONO: Record<EstadoMeta, Semaforo> = {
  cumplida: 'ok',
  cubierta: 'ok',
  urgente: 'mal',
  temprano: 'neutro',
  'en-camino': 'neutro',
  'no-llega': 'atencion',
}

const BADGE: Record<EstadoMeta, string> = {
  cumplida: 'Cumplida',
  cubierta: 'Cubierta',
  urgente: 'Urgente',
  temprano: 'En curso',
  'en-camino': 'En camino',
  'no-llega': 'No llega',
}

/** Lo que sirve en el momento de pagar: cuánto falta y cuánto por día. */
function ResumenMeta({ meta }: { meta: Meta }) {
  const tono = TONO[meta.estado]
  const pct = porcentaje(meta.comprometido, meta.minimo)
  return (
    <>
      <p className="gap-space-xs text-body-sm text-on-surface-variant flex items-baseline">
        <Monto tono={tono} className="text-headline-md">
          {formatoARS(meta.gastado)}
        </Monto>
        <ConMontos>{`de ${formatoARS(meta.minimo)}`}</ConMontos>
      </p>
      <Barra
        porcentaje={pct}
        tono={tono}
        etiqueta={`Meta ${meta.banco}: ${Math.round(pct)}% del mínimo`}
      />
      <p className="text-body-md text-on-surface">
        <ConMontos>{meta.titulo}</ConMontos>
      </p>
    </>
  )
}

/** El porqué y, si hace falta, qué pasar a la tarjeta. */
function DetalleMeta({ meta }: { meta: Meta }) {
  return (
    <>
      <p className="text-body-sm text-on-surface-variant">
        <ConMontos>{meta.detalle}</ConMontos>
      </p>
      {meta.consejo && (
        <p className="text-body-sm text-on-surface">
          <ConMontos>{meta.consejo}</ConMontos>
        </p>
      )}
      {meta.comprometido > meta.gastado && (
        <p className="text-body-sm text-on-surface-variant">
          <ConMontos>
            {`Incluye ${formatoARS(meta.comprometido - meta.gastado)} de débitos automáticos por llegar.`}
          </ConMontos>
        </p>
      )}
    </>
  )
}

function BadgeMeta({ meta }: { meta: Meta }) {
  return <Badge tono={TONO[meta.estado]}>{BADGE[meta.estado]}</Badge>
}

/** La misma meta en el dashboard de desktop: con lugar, no hace falta plegarla. */
export function MetaAbierta({ meta }: { meta: Meta }) {
  return (
    <Card>
      <div className="gap-space-sm flex items-center">
        <h2 className="text-headline-sm text-on-surface flex-1">Meta {meta.banco}</h2>
        <BadgeMeta meta={meta} />
      </div>
      <ResumenMeta meta={meta} />
      <DetalleMeta meta={meta} />
    </Card>
  )
}

/**
 * La meta mínima de consumo con tarjeta, en el Home. La lógica entera vive en
 * `metaDelMes` (`lib/core/meta.ts`); acá solo se pinta. La barra mide lo
 * comprometido —gastado más los débitos que faltan— contra el mínimo.
 *
 * Cerrada muestra lo único que sirve en el momento de pagar: cuánto falta y
 * cuánto por día hasta el cierre. Abierta, el porqué en una línea y, si hace
 * falta, qué pasar a la tarjeta. Nada de párrafos: se lee parado en la caja.
 */
export function MetaTarjeta({ meta }: { meta: Meta }) {
  return (
    <CardPlegable
      titulo={`Meta ${meta.banco}`}
      badge={<BadgeMeta meta={meta} />}
      resumen={<ResumenMeta meta={meta} />}
    >
      <DetalleMeta meta={meta} />
    </CardPlegable>
  )
}
