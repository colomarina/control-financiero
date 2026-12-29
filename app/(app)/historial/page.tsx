import { getMovimientosDesde } from '@/lib/db/movimientos'
import { getComprasEnCuotas } from '@/lib/db/cuotas'
import { getConfig } from '@/lib/db/config'
import { mesActual, nombreMes } from '@/lib/core/fechas'
import { cuotasEntre } from '@/lib/core/cuotas'
import {
  resumenMensual,
  promedioMensual,
  variacionContraMesAnterior,
  totalPorCategoria,
  serieEvolucion,
  mesesConDatos,
} from '@/lib/core/historial'
import { formatoARS, formatoCorto, formatoEstimado, porcentaje } from '@/lib/core/dinero'
import { GraficoEvolucion } from '@/components/GraficoEvolucion'
import { BuscadorMovimientos } from '@/components/BuscadorMovimientos'
import { Seccion } from '@/components/Seccion'
import {
  Card,
  TituloCard,
  MontoHero,
  Barra,
  Monto,
  Separador,
} from '@/components/ds'
import { Bloque } from '@/components/dashboard/Bloque'
import { BarrasMeses } from '@/components/dashboard/Evolucion'
import { MovimientosHistorial } from '@/components/dashboard/BloqueMovimientos'

/** Más de un año de barras no se lee: lo anterior está en la tabla. */
const MESES_GRAFICO = 12

/** "+5%", "−2%". En neutro: gastar más que el mes pasado no es haberse excedido. */
function textoVariacion(variacion: number | null): string {
  if (variacion === null) return '—'
  const n = Math.round(variacion)
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`
}

/**
 * Historial, en secciones plegables — el mismo patrón que Configuración.
 *
 * Son cuatro bloques largos (el buscador con todo el histórico, el gráfico, la
 * tabla mes a mes y el reparto por categoría) y apilados abiertos obligaban a
 * scrollear cuatro pantallas. Plegados, la pantalla entra entera y cada cosa
 * está a un tap, con el contador adelantando qué hay adentro.
 *
 * Desde `lg` no hay nada que plegar: el gráfico, la tabla y los movimientos con
 * sus filtros se ven juntos. Lo elige el CSS, como en Este mes.
 *
 * "Mes a mes" arranca abierta porque es la columna vertebral de la pantalla; el
 * promedio queda afuera de toda sección porque es el número de portada.
 */
export default async function HistorialPage() {
  const mes = mesActual()
  const config = await getConfig()

  // Todo el histórico: son pocos cientos de filas, entra de una.
  const [movs, compras] = await Promise.all([
    getMovimientosDesde('2000-01'),
    getComprasEnCuotas(),
  ])

  // Las cuotas entran hasta `mes` y ni uno más. Sin el corte, el mes a mes
  // listaría hasta la última cuota del plan más largo y, peor, `promedioMensual`
  // promediaría esos meses futuros como CERRADOS —solo excluye el que viene
  // marcado `enCurso`—, así que el "Promedio mensual" de portada quedaría mal
  // y el gráfico de evolución dibujaría un futuro que todavía no pasó. Lo que
  // viene se mira en Fijos y cuotas, que existe justo para eso.
  const conCuotas = [...movs, ...cuotasEntre(compras, '2000-01', mes)]

  const filas = resumenMensual(conCuotas, {
    sueldoCentavos: config.sueldoCentavos,
    mesEnCurso: mes,
  })
  const promedio = promedioMensual(filas)
  const categorias = totalPorCategoria(conCuotas, mesesConDatos(conCuotas))
  const totalCategorias = [...categorias.values()].reduce((a, b) => a + b, 0)

  if (filas.length === 0) {
    return (
      <div className="gap-space-lg flex flex-col">
        <h1 className="text-headline-lg-mobile text-on-surface">Historial</h1>
        <Card>
          <p className="text-body-md text-on-surface-variant text-center">
            Todavía no hay movimientos cargados.
          </p>
        </Card>
      </div>
    )
  }

  // `mesesConDatos` los da del más viejo al más nuevo; en un selector se busca
  // primero el mes reciente.
  const meses = [...mesesConDatos(conCuotas)].reverse()
  const cantidad = `${filas.length} ${filas.length === 1 ? 'mes' : 'meses'}`

  const reparto = (
    <>
      {[...categorias].slice(0, 10).map(([categoria, centavos]) => (
        <div key={categoria} className="gap-space-xs flex flex-col">
          <div className="gap-space-sm flex items-baseline justify-between">
            <span className="text-body-md text-on-surface truncate">{categoria}</span>
            <Monto className="shrink-0">{formatoARS(centavos)}</Monto>
          </div>
          <Barra
            porcentaje={porcentaje(centavos, totalCategorias)}
            tono="ok"
            etiqueta={`${categoria}: ${Math.round(porcentaje(centavos, totalCategorias))}% del total`}
          />
        </div>
      ))}
      <p className="text-body-sm text-on-surface-variant">
        Acumulado de todos los meses cargados.
      </p>
    </>
  )

  const notaPromedio = `Sobre los meses cerrados. ${nombreMes(mes)} está en curso y no entra.`

  return (
    <div
      data-ancho="completo"
      className="gap-space-md mx-auto flex w-full flex-col lg:max-w-[70rem]"
    >
      <header>
        <h1 className="text-headline-lg-mobile text-on-surface">Historial</h1>
        <p className="text-body-sm text-on-surface-variant">{cantidad} con movimientos</p>
      </header>

      <div className="gap-space-md flex flex-col lg:hidden">
        {promedio > 0 && (
          <Card>
            <TituloCard>Promedio mensual</TituloCard>
            <MontoHero>{formatoEstimado(promedio)}</MontoHero>
            <p className="text-body-sm text-on-surface-variant">{notaPromedio}</p>
          </Card>
        )}

        <Seccion titulo="Buscar" contador={`${conCuotas.length} movimientos`}>
          <BuscadorMovimientos movimientos={conCuotas} meses={meses} />
        </Seccion>

        {/* Con un solo mes no hay evolución que dibujar. */}
        {filas.length >= 2 && (
          <Seccion titulo="Evolución" montarAlAbrir>
            <GraficoEvolucion datos={serieEvolucion(filas)} />
          </Seccion>
        )}

        <Seccion titulo="Mes a mes" contador={cantidad} abierta>
          <ul>
            {filas.map((f, i) => (
              <li key={f.mes}>
                {i > 0 && <Separador />}
                {/* Sin ícono: sería el mismo en todas, y ese ancho es el que
                    necesita el desglose para entrar entero. */}
                <div className="gap-space-sm py-space-sm flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="text-body-md text-on-surface">{nombreMes(f.mes)}</p>
                    <p className="text-body-sm text-on-surface-variant">
                      Tarjeta {formatoCorto(f.tarjeta)} · Efec. {formatoCorto(f.efectivo)}
                    </p>
                  </div>
                  <div className="gap-space-xs flex shrink-0 flex-col items-end">
                    <Monto>{formatoARS(f.total)}</Monto>
                    <span className="text-body-sm text-on-surface-variant tabular-nums">
                      {f.enCurso
                        ? 'en curso'
                        : textoVariacion(variacionContraMesAnterior(filas, f.mes))}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-body-sm text-on-surface-variant">
            El porcentaje es contra el mes anterior.
          </p>
        </Seccion>

        <Seccion titulo="En qué se va" contador={`${categorias.size} categorías`}>
          {reparto}
        </Seccion>
      </div>

      <div className="gap-space-md hidden flex-col lg:flex">
        <div className="gap-space-md grid items-start xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="gap-space-md flex min-w-0 flex-col">
            <Bloque titulo={promedio > 0 ? 'Promedio mensual' : 'Evolución'}>
              {promedio > 0 && (
                <div className="gap-space-xs flex flex-col">
                  <MontoHero>{formatoEstimado(promedio)}</MontoHero>
                  <p className="text-body-sm text-on-surface-variant">
                    {notaPromedio} En el gráfico es la línea punteada.
                  </p>
                </div>
              )}
              {filas.length >= 2 && (
                <BarrasMeses
                  datos={serieEvolucion(filas.slice(0, MESES_GRAFICO))}
                  promedio={promedio}
                />
              )}
            </Bloque>

            <Bloque titulo="Mes a mes">
              <table className="text-body-md text-on-surface-variant w-full text-left tabular-nums">
                <thead>
                  <tr className="text-body-sm *:pb-space-xs *:px-space-sm *:font-normal">
                    <th>Mes</th>
                    <th className="text-right">Tarjeta</th>
                    <th className="text-right">Efectivo y transf.</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Contra el anterior</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((f) => (
                    <tr
                      key={f.mes}
                      className="border-surface-container-high *:px-space-sm border-t *:py-2.5"
                    >
                      <td className="text-on-surface">{nombreMes(f.mes)}</td>
                      <td className="text-right">
                        <Monto className="text-on-surface-variant">{formatoARS(f.tarjeta)}</Monto>
                      </td>
                      <td className="text-right">
                        <Monto className="text-on-surface-variant">{formatoARS(f.efectivo)}</Monto>
                      </td>
                      <td className="text-right">
                        <Monto>{formatoARS(f.total)}</Monto>
                      </td>
                      <td className="text-right">
                        {f.enCurso
                          ? 'en curso'
                          : textoVariacion(variacionContraMesAnterior(filas, f.mes))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Bloque>
          </div>

          <Bloque titulo="En qué se va">{reparto}</Bloque>
        </div>

        <MovimientosHistorial movimientos={conCuotas} meses={meses} />
      </div>
    </div>
  )
}
