import { formatoARS, porcentaje } from '@/lib/core/dinero'
import type { Mes } from '@/lib/core/fechas'
import { aPesosMep, formatoUSD, textoMeses, type Cartera } from '@/lib/core/inversiones'
import type { Operacion } from '@/lib/schemas/operacion'
import type { SaltoDePrecio } from '@/lib/precios'
import { Barra, Banner, Card, ConMontos, Monto, MontoHero } from '@/components/ds'
import { Bloque } from '@/components/dashboard/Bloque'
import { Icono } from '@/components/Icono'
import { LinkConEstado } from '@/components/LinkConEstado'
import { AvisoSalto } from './AvisoSalto'
import { ListaActivos } from './ListaActivos'
import { PlanLibertad } from './PlanLibertad'

export interface DatosInversiones {
  mes: Mes
  cartera: Cartera
  mepCentavos: number
  precios: ReadonlyMap<string, number>
  operaciones: Operacion[]
  /** Gasto promedio sin inversión, en centavos de peso. `null` sin meses cerrados. */
  gastoMensual: number | null
  invertido: number
  planeado: number
  saltos: SaltoDePrecio[]
  cobros: Array<{ ticker: string; texto: string }>
}

/** La cartera ya calculada. Acá no hay cuentas ni consultas: solo se dibuja. */
export function VistaInversiones(d: DatosInversiones) {
  const { cartera: c } = d
  const valorPesos = aPesosMep(c.valor, d.mepCentavos)

  return (
    <>
      <div className="gap-space-md grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card>
          <h2 className="text-headline-sm text-on-surface">Lo que construiste</h2>
          <div>
            <MontoHero className="lg:text-display-currency">{formatoUSD(c.valor)}</MontoHero>
            <Monto className="text-body-md text-on-surface-variant">{formatoARS(redondo(valorPesos))}</Monto>
          </div>
          {/* En desktop la card se estira hasta las del costado: la barra va al pie
              para que el aire no quede como un hueco abajo. */}
          <div className="lg:mt-auto">
            <Partes cartera={c} />
          </div>
        </Card>

        <div className="gap-space-md grid">
          {d.gastoMensual !== null && d.gastoMensual > 0 && (
            <Card>
              <h2 className="text-headline-sm text-on-surface">Tu respaldo</h2>
              <p className="text-headline-md text-on-surface">
                Te cubre {textoMeses(valorPesos / d.gastoMensual)} de gastos
              </p>
              <p className="text-body-md text-on-surface-variant">
                <ConMontos>
                  {`Gastás unos ${formatoARS(redondo(d.gastoMensual))} por mes, sin contar lo que invertís.`}
                </ConMontos>
              </p>
            </Card>
          )}
          <Bloque
            titulo="Este mes invertiste"
            ver={{ href: '/presupuesto', texto: 'Ver presupuesto' }}
          >
            <EsteMes invertido={d.invertido} planeado={d.planeado} />
          </Bloque>
        </div>
      </div>

      {d.cobros.map((a) => (
        <div
          key={a.ticker}
          className="bg-surface-container-high px-space-md gap-space-sm flex min-h-14 items-center rounded-xl py-2"
        >
          <Icono nombre="payments" className="text-on-secondary-container shrink-0 text-[20px]" />
          <p className="text-body-md text-on-surface flex-1">{a.texto}</p>
          <LinkConEstado
            href={`/inversiones/cargar?tipo=cobro&ticker=${a.ticker}`}
            className="text-body-md text-primary focus-visible:ring-primary flex min-h-11 shrink-0 items-center rounded-lg outline-none focus-visible:ring-2"
            pendiente={<Icono nombre="progress_activity" className="animate-spin text-[20px]" />}
          >
            Cargar cobro
          </LinkConEstado>
        </div>
      ))}

      {d.saltos.map((s) => (
        <AvisoSalto
          key={s.ticker}
          ticker={s.ticker}
          clase={s.clase}
          cantidad={
            c.grupos.flatMap((g) => g.activos).find((a) => a.ticker === s.ticker)?.cantidad ?? 0
          }
        />
      ))}

      {c.sinPrecio.length > 0 && (
        <Banner icono="info">
          {`No encontré el precio de ${c.sinPrecio.join(', ')}, así que no está sumado en ningún total.`}
        </Banner>
      )}

      <Card>
        <h2 className="text-headline-sm text-on-surface">En qué está</h2>
        <ListaActivos cartera={c} precios={d.precios} operaciones={d.operaciones} />
      </Card>

      <PlanLibertad valor={c.valor} mes={d.mes} />
    </>
  )
}

/** Miles redondos: es una estimación y los pesos sueltos sugieren otra cosa. */
const redondo = (centavos: number) => Math.round(centavos / 100_000) * 100_000

/** La barra en dos: lo puesto y lo que creció. Si bajó, lo que falta queda vacío. */
function Partes({ cartera: c }: { cartera: Cartera }) {
  const crecio = c.resultado >= 0
  const total = Math.max(c.valor, c.puesto)
  const pct = c.resultadoPct === null ? '' : ` ${Math.round(Math.abs(c.resultadoPct))}%`

  return (
    <div>
      <div aria-hidden className="bg-surface-container-highest mt-space-sm flex h-4 gap-0.5 overflow-hidden rounded">
        <div
          className="bg-on-secondary-container rounded"
          style={{ width: `${porcentaje(Math.min(c.valor, c.puesto), total)}%` }}
        />
        {crecio && <div className="bg-primary-container flex-1 rounded" />}
      </div>
      <dl className="mt-space-sm gap-space-md flex justify-between">
        <div>
          <dt className="text-body-md text-on-surface-variant">Pusiste</dt>
          <dd>
            <Monto className="text-headline-md">{formatoUSD(c.puesto)}</Monto>
          </dd>
        </div>
        <div className="text-right">
          <dt className="text-body-md text-on-surface-variant">
            {crecio ? 'Creció' : 'Bajó'}
            {pct}
          </dt>
          <dd>
            <Monto className="text-headline-md">{formatoUSD(Math.abs(c.resultado))}</Monto>
          </dd>
        </div>
      </dl>
    </div>
  )
}

function EsteMes({ invertido, planeado }: { invertido: number; planeado: number }) {
  if (planeado === 0) {
    return (
      <div>
        <Monto className="text-headline-md">{formatoARS(invertido)}</Monto>
        <p className="text-body-md text-on-surface-variant">No planeaste inversión para este mes.</p>
      </div>
    )
  }
  const falta = planeado - invertido
  return (
    <div className="gap-space-sm flex flex-col">
      <p className="text-headline-md text-on-surface">
        <ConMontos>{`${formatoARS(invertido)} de ${formatoARS(planeado)}`}</ConMontos>
      </p>
      <Barra porcentaje={porcentaje(invertido, planeado)} etiqueta="Invertido de lo planeado" />
      <p className="text-body-md text-on-surface-variant">
        <ConMontos>
          {falta > 0 ? `Te faltan ${formatoARS(falta)} para lo que planeaste.` : 'Llegaste a lo que planeaste.'}
        </ConMontos>
      </p>
    </div>
  )
}
