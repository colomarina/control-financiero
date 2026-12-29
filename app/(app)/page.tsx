import { getMovimientosDesde } from '@/lib/db/movimientos'
import { getGastosFijos } from '@/lib/db/gastosFijos'
import { getComprasEnCuotas } from '@/lib/db/cuotas'
import { getConfig } from '@/lib/db/config'
import { getTarjetas } from '@/lib/db/tarjetas'
import { getPlanDelMes } from '@/lib/db/presupuesto'
import { metaDelMes } from '@/lib/core/meta'
import { gastoPorTarjeta } from '@/lib/core/tarjetas'
import { MetaAbierta, MetaTarjeta } from '@/components/MetaTarjeta'
import { mesActual, nombreMes, diaActual, diasDelMes, sumarMeses } from '@/lib/core/fechas'
import {
  gastoTarjetaMes,
  gastoEfectivoMes,
  movimientosDesde,
  movimientosOrdenados,
} from '@/lib/core/gastos'
import { cuotasDelMes, cuotasEntre, proximosMeses } from '@/lib/core/cuotas'
import { categoriasDelMes } from '@/lib/core/categorias'
import { promedioMensual, resumenMensual, serieEvolucion } from '@/lib/core/historial'
import { presupuestoVsReal, resumenPresupuesto } from '@/lib/core/presupuesto'
import { recorridoDelMes } from '@/lib/core/recorrido'
import { resumenTope, disponiblePorDia } from '@/lib/core/topes'
import { checklistFijos, fijosPendientes, contadorFijos } from '@/lib/core/fijos'
import { prediccionDelTope, superaElTope, margenDisponible } from '@/lib/core/prediccion'
import { formatoARS, formatoEstimado } from '@/lib/core/dinero'
import { BarraTope } from '@/components/BarraTope'
import { MovimientosMes } from '@/components/MovimientosMes'
import { Badge, Banner, ConMontos, Monto } from '@/components/ds'
import { CardPlegable } from '@/components/CardPlegable'
import { BotonPrivado } from '@/components/BotonPrivado'
import { BloqueCuotas, BloqueFijos, BloquePresupuesto } from '@/components/dashboard/Costado'
import { DetalleMes } from '@/components/dashboard/DetalleMes'
import { Evolucion } from '@/components/dashboard/Evolucion'
import { RecorridoMes, type TopeDelMes } from '@/components/dashboard/RecorridoMes'

/** Desde cuándo mira el histórico completo, igual que el Historial. */
const INICIO = '2000-01'
/** Cuántos meses entran en el gráfico de evolución, con el actual. */
const MESES_EVOLUCION = 6

/**
 * Este mes. Una sola página con dos disposiciones: las cards plegables del
 * celular y el dashboard de desktop. Las dos muestran los mismos números, que
 * se calculan una vez acá; el CSS decide cuál se ve.
 */
export default async function HomePage() {
  const mes = mesActual()
  const config = await getConfig()

  // Una sola consulta trae todo el histórico, que es lo que mira la evolución.
  // Todo lo demás recibe `movs`, recortado a la ventana de la predicción: con
  // el histórico entero la meta daría distinto (ver `movimientosDesde`).
  const desde = sumarMeses(mes, -config.mesesHistorico)
  const [historico, fijos, compras, tarjetas, plan] = await Promise.all([
    getMovimientosDesde(INICIO),
    getGastosFijos(),
    getComprasEnCuotas(),
    getTarjetas(),
    getPlanDelMes(mes),
  ])
  const movs = movimientosDesde(historico, desde)

  // `movs` son los movimientos reales y no se tocan: los fijos se derivan
  // contando movimientos por comercio, y una cuota de un comercio fijo haría
  // que el fijo lea como pagado sin que llegara nada. `conCuotas` es la lista
  // mezclada para todo lo que sí tiene que ver la cuota (topes, lista).
  const cuotasMes = cuotasDelMes(compras, mes)
  const conCuotas = [...movs, ...cuotasEntre(compras, desde, mes)]

  const hoy = diaActual()
  const dias = diasDelMes(mes)

  const tarjeta = resumenTope(
    gastoTarjetaMes(conCuotas, mes),
    config.topeTarjetaCentavos,
    config.umbralCercaPct,
  )
  const efectivo = resumenTope(
    gastoEfectivoMes(conCuotas, mes),
    config.topeEfectivoCentavos,
    config.umbralCercaPct,
  )

  // Cada tope tiene su propio cierre. Los fijos pesan solo contra tarjeta.
  const pendientes = fijosPendientes(fijos, movs, mes)
  const cierre = (tope: 'tarjeta' | 'efectivo') =>
    prediccionDelTope({
      movsReales: movs,
      cuotasMes,
      fijos,
      mes,
      tope,
      mesesHistorico: config.mesesHistorico,
      diaActual: hoy,
    })
  const { prediccion, puntualesMes } = cierre('tarjeta')
  const { prediccion: prediccionEfectivo, puntualesMes: puntualesEfectivo } = cierre('efectivo')

  // Cuánto podés gastar por día: el margen del tope repartido entre los días
  // que quedan, contando hoy.
  const diasConHoy = dias - hoy + 1
  const porDiaTarjeta = disponiblePorDia(
    margenDisponible({
      tope: config.topeTarjetaCentavos,
      gastadoReal: tarjeta.gastado,
      fijosPendientes: pendientes,
    }),
    diasConHoy,
  )
  const porDiaEfectivo = disponiblePorDia(
    margenDisponible({
      tope: config.topeEfectivoCentavos,
      gastadoReal: efectivo.gastado,
      fijosPendientes: 0,
    }),
    diasConHoy,
  )

  // La meta del banco: como el cierre estimado, recibe solo movimientos reales
  // y las cuotas del mes aparte (ver la tabla de cuotas en CLAUDE.md).
  const meta = metaDelMes({
    movsReales: movs,
    cuotasMes,
    fijos,
    tarjetas,
    mes,
    diaActual: hoy,
    mesesHistorico: config.mesesHistorico,
    minimo: config.metaMinimoCentavos,
    colchon: config.metaColchonCentavos,
    diaCierre: config.metaDiaCierre,
  })

  const fijosContador = contadorFijos(fijos, movs, mes)
  const delMes = movimientosOrdenados(conCuotas, mes)
  const seVaAPasar = superaElTope(prediccion, config.topeTarjetaCentavos)
  const efectivoSePasa = superaElTope(prediccionEfectivo, config.topeEfectivoCentavos)
  // Ya pasado es un hecho (rojo); que se vaya a pasar, una proyección (ámbar).
  const tarjetaExcedida = tarjeta.estado === 'excedido'
  const efectivoExcedido = efectivo.estado === 'excedido'

  // --- Solo desktop -------------------------------------------------------
  const recorrido = (tope: TopeDelMes['id'], prediccionTope: typeof prediccion) =>
    recorridoDelMes({
      movs: conCuotas,
      mes,
      tope,
      diaActual: hoy,
      mesesHistorico: config.mesesHistorico,
      prediccion: prediccionTope,
    })
  const nombrar = (puntuales: typeof puntualesMes) =>
    puntuales.map((m) => `${m.comercio} ${formatoARS(m.importeCentavos)}`)
  const topes: TopeDelMes[] = [
    {
      id: 'tarjeta',
      titulo: 'Tarjeta',
      resumen: tarjeta,
      porDia: porDiaTarjeta,
      prediccion,
      sePasa: seVaAPasar,
      fijosPendientes: pendientes,
      puntuales: nombrar(puntualesMes),
      desglose: gastoPorTarjeta(conCuotas, tarjetas, mes),
      puntos: recorrido('tarjeta', prediccion),
    },
    {
      id: 'efectivo',
      titulo: 'Efectivo y transferencias',
      resumen: efectivo,
      porDia: porDiaEfectivo,
      prediccion: prediccionEfectivo,
      sePasa: efectivoSePasa,
      fijosPendientes: 0,
      puntuales: nombrar(puntualesEfectivo),
      desglose: [],
      puntos: recorrido('efectivo', prediccionEfectivo),
    },
  ]

  // Con cuotas y cortando en el mes actual, igual que el Historial: el
  // promedio tiene que dar lo mismo en las dos pantallas.
  const meses = resumenMensual([...historico, ...cuotasEntre(compras, INICIO, mes)], {
    mesEnCurso: mes,
  })
  // El presupuesto y los fijos, solo con movimientos reales.
  const filasPresupuesto = presupuestoVsReal(plan, movs, mes, config.umbralCercaPct)

  return (
    // `zona-privada`: acá adentro el ojito del encabezado tapa los importes.
    <div data-ancho="completo" className="zona-privada gap-space-lg flex flex-col">
      <header className="gap-space-sm flex items-center">
        <div className="min-w-0 flex-1">
          <h1 className="text-headline-lg-mobile text-on-surface">{nombreMes(mes)}</h1>
          <p className="text-body-sm text-on-surface-variant">
            Día {hoy} de {dias}
          </p>
        </div>
        <BotonPrivado />
      </header>

      <div className="gap-space-lg flex flex-col lg:hidden">
        <div className="gap-space-sm flex flex-col">
          <BarraTope
            titulo="Tarjeta"
            resumen={tarjeta}
            porDia={porDiaTarjeta}
            desglose={gastoPorTarjeta(conCuotas, tarjetas, mes)}
          />
          <BarraTope
            titulo="Efectivo y transferencias"
            resumen={efectivo}
            porDia={porDiaEfectivo}
          />
          {meta && <MetaTarjeta meta={meta} />}

          <CardPlegable
            titulo="Cierre estimado"
            badge={
              tarjetaExcedida || efectivoExcedido ? (
                <Badge tono="mal">Te pasás</Badge>
              ) : (
                (seVaAPasar || efectivoSePasa) && <Badge tono="atencion">Ojo</Badge>
              )
            }
            resumen={
              prediccion.status === 'temprano' ? (
                <p className="text-body-sm text-on-surface-variant">{prediccion.mensaje}</p>
              ) : (
                <div className="gap-space-xs flex flex-col">
                  <div className="gap-space-sm flex items-baseline justify-between">
                    <span className="text-body-md text-on-surface-variant">Tarjeta</span>
                    <Monto
                      tono={tarjetaExcedida ? 'mal' : seVaAPasar ? 'atencion' : 'neutro'}
                      className="text-headline-md"
                    >
                      {formatoEstimado(prediccion.normal)}
                    </Monto>
                  </div>
                  {prediccionEfectivo.status === 'proyeccion' && (
                    <div className="gap-space-sm flex items-baseline justify-between">
                      <span className="text-body-md text-on-surface-variant">
                        Efectivo y transferencias
                      </span>
                      <Monto
                        tono={efectivoExcedido ? 'mal' : efectivoSePasa ? 'atencion' : 'neutro'}
                      >
                        {formatoEstimado(prediccionEfectivo.normal)}
                      </Monto>
                    </div>
                  )}
                </div>
              )
            }
          >
            {prediccion.status === 'proyeccion' && (
              <>
                <p className="text-body-sm text-on-surface-variant">
                  <ConMontos>
                    {`Tarjeta entre ${formatoEstimado(prediccion.optimista)} y ${formatoEstimado(prediccion.pesimista)} · ` +
                      `quedan ${prediccion.diasRestantes} ${prediccion.diasRestantes === 1 ? 'día' : 'días'}`}
                  </ConMontos>
                </p>
                <p className="text-body-sm text-on-surface-variant">
                  <ConMontos>{`Ritmo ~${formatoEstimado(prediccion.ritmoDiario)}/día`}</ConMontos>
                </p>
                {puntualesMes.length > 0 && (
                  <p className="text-body-sm text-on-surface-variant">
                    <ConMontos>
                      {'Contadas aparte: ' +
                        puntualesMes
                          .slice(0, 2)
                          .map((m) => `${m.comercio} ${formatoARS(m.importeCentavos)}`)
                          .join(' · ') +
                        (puntualesMes.length > 2 ? ` · +${puntualesMes.length - 2} más` : '')}
                    </ConMontos>
                  </p>
                )}
                {prediccion.puntualesEsperados > 0 && (
                  <p className="text-body-sm text-on-surface-variant">
                    <ConMontos>
                      {`Incluye ~${formatoEstimado(prediccion.puntualesEsperados)} de compras grandes que solés hacer`}
                    </ConMontos>
                  </p>
                )}
                {seVaAPasar && !tarjetaExcedida && (
                  <p className="text-body-md text-tertiary">
                    A este ritmo te pasás del tope de tarjeta.
                  </p>
                )}
              </>
            )}

            {tarjetaExcedida && (
              <p className="text-body-md text-error">Ya te pasaste del tope de tarjeta.</p>
            )}
            {efectivoExcedido && (
              <p className="text-body-md text-error">Ya te pasaste del tope de efectivo.</p>
            )}
            {efectivoSePasa && !efectivoExcedido && (
              <p className="text-body-md text-tertiary">
                A este ritmo te pasás del tope de efectivo.
              </p>
            )}

            {pendientes > 0 && (
              <Banner icono="event_repeat">
                <ConMontos>
                  {`Incluye ${formatoARS(pendientes)} de fijos pendientes · ` +
                    `${fijosContador.pendientes + fijosContador.parciales} sin pagar.`}
                </ConMontos>
              </Banner>
            )}
          </CardPlegable>
        </div>

        <MovimientosMes movimientos={delMes} />
      </div>

      <div className="gap-space-md hidden flex-col lg:flex">
        <RecorridoMes topes={topes} meta={meta && <MetaAbierta meta={meta} />} />
        <DetalleMes
          movimientos={delMes}
          categorias={categoriasDelMes({
            movs: conCuotas,
            mes,
            diaActual: hoy,
            mesesHistorico: config.mesesHistorico,
          })}
          evolucion={
            // Con un solo mes no hay evolución que dibujar.
            meses.length >= 2 && (
              <Evolucion
                datos={serieEvolucion(meses.slice(0, MESES_EVOLUCION))}
                promedio={promedioMensual(meses)}
              />
            )
          }
          costado={
            <>
              <BloquePresupuesto
                filas={filasPresupuesto}
                resumen={resumenPresupuesto(filasPresupuesto)}
              />
              <BloqueFijos filas={checklistFijos(fijos, movs, mes)} pendiente={pendientes} />
              <BloqueCuotas meses={proximosMeses(compras, sumarMeses(mes, 1), 3)} />
            </>
          }
        />
      </div>
    </div>
  )
}
