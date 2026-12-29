import { getOperaciones } from '@/lib/db/inversiones'
import { infoDeActivo, type OpcionActivo } from '@/lib/core/activos'
import { hoyISO } from '@/lib/core/fechas'
import { preciosDeHoy } from '@/lib/precios/data912'
import { CLASES_ACTIVO, type ClaseActivo } from '@/lib/schemas/operacion'
import { FormOperacion } from '@/components/inversiones/FormOperacion'

/** La lista de activos cambia muy poco: alcanza con pedirla una vez por hora. */
const SEGUNDOS_LISTA = 3600

export default async function CargarOperacionPage({ searchParams }: PageProps<'/inversiones/cargar'>) {
  const { tipo, ticker } = await searchParams
  const [ops, ...listas] = await Promise.all([
    getOperaciones(),
    ...CLASES_ACTIVO.map((clase) => preciosDeHoy(clase, SEGUNDOS_LISTA)),
  ])

  const opcion = (t: string, clase: ClaseActivo): OpcionActivo => ({
    ticker: t,
    clase,
    nombre: infoDeActivo(t, clase).nombre,
  })
  const enCartera = [...new Map(ops.map((o) => [o.ticker, opcion(o.ticker, o.clase)])).values()].sort(
    (a, b) => a.ticker.localeCompare(b.ticker),
  )
  // Lo que ya se tiene va primero y manda: sigue estando aunque la fuente no responda.
  const disponibles = [
    ...new Map(
      [
        ...listas.flatMap((l, i) => (l ?? []).map((p) => opcion(p.ticker, CLASES_ACTIVO[i]))),
        ...enCartera,
      ].map((o) => [o.ticker, o]),
    ).values(),
  ]

  const esCobro = tipo === 'cobro' && enCartera.length > 0
  return (
    <div className="gap-space-lg flex flex-col">
      <h1 className="text-headline-lg-mobile text-on-surface">Cargar inversión</h1>
      <FormOperacion
        disponibles={disponibles}
        enCartera={enCartera}
        hoy={hoyISO()}
        tipoInicial={esCobro ? 'cobro' : 'compra'}
        tickerInicial={esCobro && typeof ticker === 'string' ? ticker : undefined}
      />
    </div>
  )
}
