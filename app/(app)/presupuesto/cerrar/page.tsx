import { randomUUID } from 'node:crypto'
import { getComprasEnCuotas } from '@/lib/db/cuotas'
import { getConfig } from '@/lib/db/config'
import { getMovimientosDesde } from '@/lib/db/movimientos'
import { getPlanDelMes } from '@/lib/db/presupuesto'
import { getTarjetas } from '@/lib/db/tarjetas'
import { aperturaDelCierre, fechaDelCierre, lineasPorCerrar, puedeCerrar } from '@/lib/core/cierre'
import { cuotasDelMes } from '@/lib/core/cuotas'
import { fechaLarga, hoyISO, mesDe, nombreMesSolo, sumarMeses } from '@/lib/core/fechas'
import { presupuestoVsReal } from '@/lib/core/presupuesto'
import { tarjetasParaCargar } from '@/lib/core/tarjetas'
import { mesCierreSchema } from '@/lib/schemas/cierre'
import { FormCierre, MarcoCierre, NadaParaCerrar } from '@/components/FormCierre'

/**
 * Cargar lo que se gastó y no se anotó: todas las líneas del plan a las que les
 * queda plata o, con `?comercio=`, una sola. Es la misma pantalla para "Cerrar
 * diciembre" y para "Ya lo gasté".
 */
export default async function CerrarMesPage({
  searchParams,
}: PageProps<'/presupuesto/cerrar'>) {
  const params = await searchParams
  const hoy = hoyISO()
  const mes = mesCierreSchema.catch(mesDe(hoy)).parse(params.mes)
  const comercio = typeof params.comercio === 'string' ? params.comercio : null

  if (!puedeCerrar(mes, hoy)) {
    return (
      <MarcoCierre mes={mes} titulo={`Cerrar ${nombreMesSolo(mes)}`}>
        <NadaParaCerrar
          mes={mes}
          icono="event_upcoming"
          titulo="Todavía es temprano"
          detalle={`Se puede cerrar desde el ${fechaLarga(aperturaDelCierre(mes))}.`}
        />
      </MarcoCierre>
    )
  }

  const [plan, config, compras, tarjetas] = await Promise.all([
    getPlanDelMes(mes),
    getConfig(),
    getComprasEnCuotas(),
    getTarjetas(),
  ])
  // Un mes viejo queda fuera de la ventana de histórico: se arranca en el que
  // sea anterior, porque el real del mes sale de la misma lista.
  const historico = sumarMeses(mesDe(hoy), -config.mesesHistorico)
  const movs = await getMovimientosDesde(mes < historico ? mes : historico)

  const lineas = lineasPorCerrar({
    // Solo movimientos reales; las cuotas van aparte y nada más avisan.
    filas: presupuestoVsReal(plan, movs, mes, config.umbralCercaPct),
    cuotas: cuotasDelMes(compras, mes),
    movs,
    tarjetas,
  }).filter((l) => comercio === null || l.comercioId === comercio)

  return (
    <FormCierre
      key={`${mes}-${comercio}`}
      mes={mes}
      fecha={fechaDelCierre(mes, hoy)}
      esHoy={mes === mesDe(hoy)}
      sola={comercio !== null}
      lineas={lineas.map((l) => ({ ...l, id: randomUUID() }))}
      tarjetas={tarjetasParaCargar(tarjetas)}
    />
  )
}
