import Link from 'next/link'
import { formatoARS } from '@/lib/core/dinero'
import { fechaCorta } from '@/lib/core/fechas'
import { formatoUSD, ordenar, type ActivoEnCartera, type Cartera } from '@/lib/core/inversiones'
import type { Operacion, TipoOperacion } from '@/lib/schemas/operacion'
import { ConMontos, Monto, Privado } from '@/components/ds'
import { Icono } from '@/components/Icono'
import { cn } from '@/lib/utils'
import { GrupoActivos } from './GrupoActivos'

const NOMBRE_TIPO: Record<TipoOperacion, string> = {
  inicial: 'Saldo inicial',
  compra: 'Compra',
  venta: 'Venta',
  cobro: 'Cobro',
  ajuste: 'Cambio de cantidad',
}

/** Valor y resultado, alineados a la derecha. El resultado, siempre en neutro. */
function Numeros({ valor, resultado }: { valor: number; resultado: number }) {
  return (
    <span className="shrink-0 text-right lg:min-w-24">
      <Monto className="block">{formatoUSD(valor)}</Monto>
      <Monto className="text-body-sm text-on-surface-variant block">{formatoUSD(resultado, true)}</Monto>
    </span>
  )
}

/** Los activos por grupo: cuánto pesa cada uno y, al abrirlo, qué tiene adentro. */
export function ListaActivos({
  cartera,
  precios,
  operaciones,
}: {
  cartera: Cartera
  precios: ReadonlyMap<string, number>
  operaciones: Operacion[]
}) {
  return (
    <div>
      {cartera.grupos.map((g) => (
        <GrupoActivos
          key={g.nombre}
          encabezado={
            <>
              <span className="min-w-0 flex-1">
                <span className="text-body-lg text-on-surface font-medium">
                  {g.nombre}{' '}
                  <span className="text-on-surface-variant font-normal tabular-nums">{Math.round(g.pct)}%</span>
                </span>
                <span aria-hidden className="bg-surface-container-highest mt-space-sm block h-1.5 max-w-md rounded-full">
                  <span
                    className="bg-on-secondary-container block h-full rounded-full"
                    style={{ width: `${g.pct}%` }}
                  />
                </span>
              </span>
              <Numeros valor={g.valor} resultado={g.resultado} />
            </>
          }
        >
          <ul>
            {g.activos.map((a) => (
              <li key={a.ticker} className="border-surface-container-high border-t">
                <Activo
                  activo={a}
                  precio={precios.get(a.ticker)}
                  operaciones={operaciones.filter((o) => o.ticker === a.ticker)}
                />
              </li>
            ))}
          </ul>
        </GrupoActivos>
      ))}

      {cartera.sinReinvertir > 0 && (
        <Extra titulo="Sin reinvertir" detalle="Lo que cobraste o vendiste y todavía no usaste">
          <Monto>{formatoUSD(cartera.sinReinvertir)}</Monto>
        </Extra>
      )}
      {cartera.vendidos.cantidad > 0 && (
        <Extra titulo="Ya vendidos" detalle="Lo que ganaste o perdiste con lo que ya no tenés">
          <Monto>{formatoUSD(cartera.vendidos.resultado, true)}</Monto>
        </Extra>
      )}
    </div>
  )
}

function Extra({ titulo, detalle, children }: { titulo: string; detalle: string; children: React.ReactNode }) {
  return (
    <div className="border-surface-container-high gap-space-md py-space-md flex items-center justify-between border-t pr-7">
      <span>
        <span className="text-body-md text-on-surface block">{titulo}</span>
        <span className="text-body-sm text-on-surface-variant block">{detalle}</span>
      </span>
      <span className="shrink-0 whitespace-nowrap">{children}</span>
    </div>
  )
}

/** Cuánto hay: es lo que más importa cuando se junta a largo plazo, así que va en la fila. */
function Cantidad({ activo: a, className }: { activo: ActivoEnCartera; className: string }) {
  const unidad = a.clase === 'bono' ? 'nominales' : a.cantidad === 1 ? 'unidad' : 'unidades'
  return (
    <span className={cn('text-body-sm text-on-surface-variant whitespace-nowrap', className)}>
      <span className="text-label-numeric text-on-surface tabular-nums">
        <Privado mascara="***">{a.cantidad.toLocaleString('es-AR')}</Privado>
      </span>{' '}
      {unidad}
    </span>
  )
}

function Activo({
  activo: a,
  precio,
  operaciones,
}: {
  activo: ActivoEnCartera
  precio: number | undefined
  operaciones: Operacion[]
}) {
  // El caso que más confunde: un bono que vale menos porque ya devolvió plata.
  const pagoLaDiferencia = a.ventas === 0 && a.valor < a.costo && a.resultado >= 0

  return (
    <details className="group/activo">
      <summary className="gap-space-sm focus-visible:ring-primary active:bg-surface-container-high flex cursor-pointer list-none items-center rounded-lg py-3 outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
        <span className="text-body-md text-on-surface w-14 shrink-0 font-medium">{a.ticker}</span>
        <span className="min-w-0 flex-1">
          <span className="text-body-md text-on-surface block">{a.nombre !== a.ticker && a.nombre}</span>
          {a.explicacion && (
            <span className="text-body-sm text-on-surface-variant hidden lg:block">{a.explicacion}</span>
          )}
          <Cantidad activo={a} className="block lg:hidden" />
        </span>
        <Cantidad activo={a} className="hidden w-28 shrink-0 text-right lg:block" />
        <Numeros valor={a.valor} resultado={a.resultado} />
        <Icono
          nombre="expand_more"
          className="text-on-surface-variant shrink-0 text-[20px] group-open/activo:rotate-180"
        />
      </summary>

      <div className="gap-space-sm pb-space-md flex flex-col">
        {a.explicacion && (
          <p className="text-body-md text-on-surface-variant lg:hidden">{a.explicacion}.</p>
        )}
        <dl className="bg-surface-container-high p-space-md gap-space-md grid grid-cols-2 rounded-lg lg:grid-cols-3">
          <Dato titulo="Te costó">
            <Monto>{formatoUSD(a.costo)}</Monto>
          </Dato>
          <Dato titulo="Ya te pagó">
            <Monto>{formatoUSD(a.cobrado)}</Monto>
          </Dato>
          {precio !== undefined && (
            <Dato titulo={a.clase === 'bono' ? 'Precio cada 100' : 'Último precio'}>
              <span className="text-label-numeric tabular-nums">{formatoARS(precio)}</span>
            </Dato>
          )}
        </dl>
        {pagoLaDiferencia && (
          <p className="text-body-md text-on-surface-variant">
            <ConMontos>
              {`Vale menos de lo que te costó, pero ya te pagó ${formatoUSD(a.cobrado)}. En total ganaste ${formatoUSD(a.resultado)}.`}
            </ConMontos>
          </p>
        )}
        <ul aria-label={`Operaciones de ${a.ticker}`}>
          {ordenar(operaciones)
            .reverse()
            .map((o) => (
              <li key={o.id}>
                <Link
                  href={`/inversiones/operacion/${o.id}`}
                  className="gap-space-sm text-body-sm text-on-surface-variant hover:bg-surface-container-high active:bg-surface-container-high focus-visible:ring-primary px-space-sm -mx-space-sm flex min-h-11 items-center rounded-lg outline-none focus-visible:ring-2"
                >
                  <span className="tabular-nums">{fechaCorta(o.fecha)}</span>
                  <span className="text-on-surface flex-1">
                    {NOMBRE_TIPO[o.tipo]}
                    {o.cantidad > 0 && (
                      <>
                        {' de '}
                        <Privado mascara="***">{o.cantidad.toLocaleString('es-AR')}</Privado>
                      </>
                    )}
                    {o.aproximado && <span className="text-on-surface-variant">, precio aproximado</span>}
                  </span>
                  {o.tipo !== 'ajuste' && <Monto className="text-body-sm">{formatoUSD(o.usdCentavos)}</Monto>}
                  <Icono nombre="chevron_right" className="text-[18px]" />
                </Link>
              </li>
            ))}
        </ul>
      </div>
    </details>
  )
}

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-body-sm text-on-surface-variant">{titulo}</dt>
      <dd>{children}</dd>
    </div>
  )
}
