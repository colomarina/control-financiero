import type { MesComprometido } from '@/lib/core/cuotas'
import { formatoARS } from '@/lib/core/dinero'
import { nombreMes } from '@/lib/core/fechas'
import type { FilaFijo } from '@/lib/core/fijos'
import type { FilaPresupuesto, ResumenPresupuesto } from '@/lib/core/presupuesto'
import { Badge, Barra, ConMontos, Monto } from '@/components/ds'
import { Bloque } from '@/components/dashboard/Bloque'

/** Cuántas líneas entran en cada resumen. El resto está en su pantalla. */
const MAX_PRESUPUESTO = 3
const MAX_FIJOS = 5

function Renglon({ nombre, children }: { nombre: string; children: React.ReactNode }) {
  return (
    <li className="gap-space-sm flex items-baseline justify-between">
      <span className="text-body-md text-on-surface min-w-0 truncate">{nombre}</span>
      {children}
    </li>
  )
}

export function BloquePresupuesto({
  filas,
  resumen,
}: {
  filas: FilaPresupuesto[]
  resumen: ResumenPresupuesto
}) {
  if (filas.length === 0) {
    return (
      <Bloque titulo="Presupuesto" ver={{ href: '/presupuesto', texto: 'Armar el plan' }}>
        <p className="text-body-md text-on-surface-variant">No hay plan cargado para este mes.</p>
      </Bloque>
    )
  }

  const excedido = resumen.diferencia < 0
  const enAlerta = filas
    .filter((f) => f.estado === 'excedido' || f.estado === 'al-limite')
    .slice(0, MAX_PRESUPUESTO)

  return (
    <Bloque titulo="Presupuesto" ver={{ href: '/presupuesto', texto: 'Ver el plan' }}>
      <div className="gap-space-sm flex flex-col">
        <p className="gap-space-xs text-body-sm text-on-surface-variant flex flex-wrap items-baseline">
          <Monto tono={excedido ? 'mal' : 'ok'} className="text-headline-md">
            {formatoARS(Math.abs(resumen.diferencia))}
          </Monto>
          <ConMontos>
            {`${excedido ? 'por encima de' : 'te quedan de'} ${formatoARS(resumen.planeado)}`}
          </ConMontos>
        </p>
        <Barra
          porcentaje={resumen.porcentajeUsado}
          tono={excedido ? 'mal' : 'ok'}
          etiqueta={`Presupuesto: ${Math.round(resumen.porcentajeUsado)}% usado`}
        />
      </div>
      {enAlerta.length > 0 && (
        <ul className="gap-space-sm flex flex-col">
          {enAlerta.map((f) => (
            <Renglon key={f.comercioId} nombre={f.comercio}>
              <Badge tono={f.estado === 'excedido' ? 'mal' : 'atencion'}>
                {f.estado === 'excedido' ? 'Excedido' : 'Al límite'}
              </Badge>
            </Renglon>
          ))}
        </ul>
      )}
    </Bloque>
  )
}

export function BloqueFijos({ filas, pendiente }: { filas: FilaFijo[]; pendiente: number }) {
  const faltan = filas
    .filter((f) => f.estado !== 'pagado')
    .sort((a, b) => b.falta - a.falta)
  const ver = { href: '/fijos', texto: 'Ver fijos' }

  if (faltan.length === 0) {
    return (
      <Bloque titulo="Fijos sin pagar" ver={ver}>
        <p className="text-body-md text-on-surface-variant">
          {filas.length === 0 ? 'Todavía no marcaste ningún gasto como fijo.' : 'Todo pago.'}
        </p>
      </Bloque>
    )
  }

  return (
    <Bloque titulo="Fijos sin pagar" ver={ver}>
      <Monto tono="atencion" className="text-headline-md">
        {formatoARS(pendiente)}
      </Monto>
      <ul className="gap-space-sm flex flex-col">
        {faltan.slice(0, MAX_FIJOS).map((f) => (
          <Renglon key={f.gastoFijoId} nombre={f.comercio}>
            <Monto>{formatoARS(f.falta)}</Monto>
          </Renglon>
        ))}
      </ul>
      {faltan.length > MAX_FIJOS && (
        <p className="text-body-sm text-on-surface-variant">
          Y {faltan.length - MAX_FIJOS} más.
        </p>
      )}
    </Bloque>
  )
}

export function BloqueCuotas({ meses }: { meses: MesComprometido[] }) {
  if (meses.every((m) => m.total === 0)) return null
  return (
    <Bloque titulo="Cuotas que vienen" ver={{ href: '/fijos', texto: 'Ver cuotas' }}>
      <ul className="gap-space-sm flex flex-col">
        {meses.map((m) => (
          <Renglon key={m.mes} nombre={nombreMes(m.mes)}>
            <Monto>{formatoARS(m.total)}</Monto>
          </Renglon>
        ))}
      </ul>
    </Bloque>
  )
}
