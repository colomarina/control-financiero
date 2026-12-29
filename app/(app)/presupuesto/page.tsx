import Link from 'next/link'
import { getMovimientosDelMes } from '@/lib/db/movimientos'
import { getPlanDelMes } from '@/lib/db/presupuesto'
import { getComercios } from '@/lib/db/comercios'
import { getConfig } from '@/lib/db/config'
import { mesAnteriorPorCerrar, puedeCerrar } from '@/lib/core/cierre'
import { hoyISO, mesDe, nombreMes, nombreMesSolo, sumarMeses, type Mes } from '@/lib/core/fechas'
import {
  presupuestoVsReal,
  resumenPresupuesto,
  type FilaPresupuesto as Fila,
} from '@/lib/core/presupuesto'
import { formatoARS, sumar } from '@/lib/core/dinero'
import { porcentajeUsado } from '@/lib/core/topes'
import { AccesoCierre } from '@/components/AccesoCierre'
import { BotonCopiarPlan } from '@/components/BotonCopiarPlan'
import { SelectorMes } from '@/components/SelectorMes'
import { FilaPresupuesto } from '@/components/FilaPresupuesto'
import { AltaLineaPlan } from '@/components/AltaLineaPlan'
import { MoverPlata } from '@/components/MoverPlata'
import { Icono } from '@/components/Icono'
import {
  Card,
  TituloCard,
  MontoHero,
  Barra,
  Badge,
  Separador,
  botonSecundario,
} from '@/components/ds'

const MES_VALIDO = /^\d{4}-\d{2}$/

export default async function PresupuestoPage({
  searchParams,
}: PageProps<'/presupuesto'>) {
  const params = await searchParams
  const hoy = hoyISO()
  const pedido = typeof params.mes === 'string' ? params.mes : null
  const mes = pedido && MES_VALIDO.test(pedido) ? pedido : mesDe(hoy)

  // Los primeros días del mes, el que terminó también se ofrece para cerrar.
  const anterior = mes === mesDe(hoy) ? mesAnteriorPorCerrar(hoy) : null

  const [plan, movs, comercios, config, planAnterior, movsAnterior] = await Promise.all([
    getPlanDelMes(mes),
    getMovimientosDelMes(mes),
    getComercios(),
    getConfig(),
    anterior ? getPlanDelMes(anterior) : [],
    anterior ? getMovimientosDelMes(anterior) : [],
  ])

  const filas = presupuestoVsReal(plan, movs, mes, config.umbralCercaPct)
  const resumen = resumenPresupuesto(filas)

  const enElPlan = new Set(plan.map((l) => l.comercioId))
  const disponibles = comercios.filter((c) => !enElPlan.has(c.id))

  const cerrable = puedeCerrar(mes, hoy)

  const excedido = resumen.diferencia < 0
  const mesSiguiente = sumarMeses(mes, 1)

  const hayPlan = filas.length > 0

  return (
    <div
      data-ancho="completo"
      className="gap-space-lg mx-auto flex w-full flex-col lg:max-w-[70rem]"
    >
      <header className="gap-space-sm flex flex-col lg:flex-row lg:items-center lg:justify-between">
        <div className="gap-space-xs flex flex-col">
          <h1 className="text-headline-lg-mobile text-on-surface">Presupuesto</h1>
          <p className="text-body-sm text-on-surface-variant">
            La plata que separás cada mes. Los débitos automáticos están en Fijos.
          </p>
        </div>
        <div className="lg:w-72 lg:shrink-0">
          <SelectorMes mes={mes} />
        </div>
      </header>

      {/* En el celular, una columna en este orden. En desktop, el resumen y las
          acciones van a la izquierda y los comercios ocupan las dos filas de la
          derecha: la segunda es `1fr` para que el alto de la lista no separe
          las acciones del resumen. */}
      <div className="gap-space-lg lg:gap-space-md grid grid-cols-1 items-start lg:grid-cols-2 lg:grid-rows-[auto_1fr] xl:grid-cols-[24rem_minmax(0,1fr)]">
        {(anterior || hayPlan) && (
          <div className="gap-space-lg lg:gap-space-md flex min-w-0 flex-col empty:hidden lg:col-start-1">
            {anterior && (
              <CerrarMes mes={anterior} filas={presupuestoVsReal(planAnterior, movsAnterior, anterior)} />
            )}

            {hayPlan && (
              <Card>
                <div className="gap-space-sm flex items-center justify-between">
                  <TituloCard>
                    {excedido ? 'Te pasaste del plan' : 'Te queda del plan'}
                  </TituloCard>
                  {(resumen.excedidos > 0 || resumen.alLimite > 0) && (
                    <Badge tono={resumen.excedidos > 0 ? 'mal' : 'atencion'}>
                      {resumen.excedidos > 0
                        ? `${resumen.excedidos} excedido${resumen.excedidos === 1 ? '' : 's'}`
                        : `${resumen.alLimite} al límite`}
                    </Badge>
                  )}
                </div>

                <MontoHero tono={excedido ? 'mal' : 'ok'}>
                  {formatoARS(Math.abs(resumen.diferencia))}
                </MontoHero>

                <Barra
                  porcentaje={resumen.porcentajeUsado}
                  tono={excedido ? 'mal' : 'ok'}
                  etiqueta={`Presupuesto: ${Math.round(resumen.porcentajeUsado)}% usado`}
                />

                <p className="text-body-sm text-on-surface-variant tabular-nums">
                  {formatoARS(resumen.real)} de {formatoARS(resumen.planeado)}
                  {' · '}
                  {porcentajeUsado(resumen.real, resumen.planeado)}%
                </p>
              </Card>
            )}

            {hayPlan && cerrable && <CerrarMes mes={mes} filas={filas} />}
          </div>
        )}

        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {hayPlan ? (
            <section className="gap-space-sm flex flex-col">
              <h2 className="text-headline-md text-on-surface px-space-xs lg:sr-only">
                Por comercio
              </h2>
              <Card className="p-space-sm gap-0">
                <ul>
                  {filas.map((fila, i) => (
                    <li key={fila.comercioId}>
                      {i > 0 && <Separador />}
                      <FilaPresupuesto fila={fila} mes={mes} cerrable={cerrable} />
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          ) : (
            <Card className="items-center text-center">
              <p className="text-body-md text-on-surface-variant">
                No hay plan cargado para {nombreMes(mes)}.
              </p>
              <BotonCopiarPlan mes={mes} nombreAnterior={nombreMes(sumarMeses(mes, -1))} />
            </Card>
          )}
        </div>

        <div className="gap-space-lg lg:gap-space-md flex min-w-0 flex-col lg:col-start-1">
          {hayPlan && <MoverPlata filas={filas} fueraDelPlan={disponibles} mes={mes} />}

          <AltaLineaPlan comercios={disponibles} mes={mes} />

          {/* El ciclo real de esta pantalla es armar el mes que viene y después
              seguirlo. Lo segundo ya estaba; lo primero dependía de descubrir que
              el selector de arriba avanza a meses futuros. */}
          <Link
            href={`/presupuesto?mes=${mesSiguiente}`}
            className={`${botonSecundario} gap-space-sm flex items-center justify-center`}
          >
            <Icono nombre="event_upcoming" className="text-[20px]" />
            Planificar {nombreMes(mesSiguiente)}
          </Link>
        </div>
      </div>
    </div>
  )
}

/** El acceso a cerrar un mes. Sin líneas con plata no se dibuja. */
function CerrarMes({ mes, filas }: { mes: Mes; filas: Fila[] }) {
  const conPlata = filas.filter((f) => f.diferencia > 0)
  if (conPlata.length === 0) return null

  const total = sumar(...conPlata.map((f) => f.diferencia))
  return (
    <AccesoCierre
      href={`/presupuesto/cerrar?mes=${mes}`}
      icono="event_available"
      titulo={`Cerrar ${nombreMesSolo(mes)}`}
      detalle={`${conPlata.length === 1 ? '1 línea' : `${conPlata.length} líneas`} con plata · ${formatoARS(total)}`}
    />
  )
}
