import Link from 'next/link'
import { rutaDeMovimiento } from '@/lib/core/cuotas'
import { formatoARS } from '@/lib/core/dinero'
import { diaDe } from '@/lib/core/fechas'
import { medioDePago } from '@/lib/core/lineaMovimiento'
import type { MovimientoDetalle } from '@/lib/schemas/movimiento'
import { Monto } from '@/components/ds'
import { TituloMovimiento } from '@/components/ListaMovimientos'
import { LogoRed } from '@/components/LogoRed'

const celda = 'px-space-sm py-2.5'
const titulo = 'px-space-sm text-body-sm text-on-surface-variant pb-space-xs font-normal'

/**
 * Los movimientos del mes en desktop. La fila entera abre el movimiento: el
 * link del comercio se estira sobre ella, así hay un solo destino para el
 * teclado y para los lectores de pantalla.
 */
export function TablaMovimientos({ movimientos }: { movimientos: MovimientoDetalle[] }) {
  return (
    <table className="text-body-md text-on-surface-variant w-full table-fixed text-left">
      <thead>
        <tr>
          <th className={`${titulo} w-12`}>Día</th>
          <th className={titulo}>Comercio</th>
          <th className={`${titulo} w-[22%]`}>Categoría</th>
          <th className={`${titulo} w-[27%]`}>Pagado con</th>
          <th className={`${titulo} w-28 text-right`}>Importe</th>
        </tr>
      </thead>
      <tbody>
        {movimientos.map((m) => (
          <tr
            key={m.id}
            className="border-surface-container-high hover:bg-surface-container-high active:bg-surface-container-highest relative border-t transition-colors"
          >
            <td className={`${celda} tabular-nums`}>{diaDe(m.fecha)}</td>
            <td className={celda}>
              <Link
                href={rutaDeMovimiento(m)}
                className="text-on-surface focus-visible:after:ring-primary block truncate outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2"
              >
                <TituloMovimiento m={m} />
              </Link>
            </td>
            <td className={`${celda} truncate`}>{m.categoria}</td>
            <td className={`${celda} truncate`}>
              {m.tarjetaRed && <LogoRed red={m.tarjetaRed} ancho={20} className="mr-1.5" />}
              {medioDePago(m)}
            </td>
            <td className={`${celda} text-right`}>
              <Monto>{formatoARS(m.importeCentavos)}</Monto>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
