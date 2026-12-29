'use client'

import dynamic from 'next/dynamic'
import { formatoARS, formatoCorto } from '@/lib/core/dinero'
import { nombreMes } from '@/lib/core/fechas'
import type { PuntoEvolucion } from '@/lib/core/historial'
import { ConMontos, Esqueleto } from '@/components/ds'
import { useEsDesktop } from '@/components/useEsDesktop'
import { Bloque } from '@/components/dashboard/Bloque'

const GraficoMeses = dynamic(
  () => import('@/components/dashboard/GraficoMeses').then((m) => m.GraficoMeses),
  { ssr: false, loading: () => <Esqueleto className="h-62 w-full" /> },
)

/** Las barras de cada mes contra el promedio. Se monta solo en desktop. */
export function BarrasMeses({ datos, promedio }: { datos: PuntoEvolucion[]; promedio: number }) {
  const esDesktop = useEsDesktop()
  return (
    <>
      <div className="h-62">
        {esDesktop && <GraficoMeses datos={datos} promedio={promedio} />}
      </div>
      <ul className="sr-only">
        {datos.map((p) => (
          <li key={p.mes}>
            {nombreMes(p.mes)}: {formatoARS(p.total)}
          </li>
        ))}
      </ul>
    </>
  )
}

export function Evolucion({ datos, promedio }: { datos: PuntoEvolucion[]; promedio: number }) {
  return (
    <Bloque titulo="Evolución mes a mes" ver={{ href: '/historial', texto: 'Ver historial' }}>
      <p className="text-body-sm text-on-surface-variant">
        <ConMontos>
          {promedio > 0
            ? `La línea punteada es tu promedio: ${formatoCorto(promedio)}. El mes en curso va en gris y no entra.`
            : 'Gasto total de cada mes. El mes en curso va en gris.'}
        </ConMontos>
      </p>
      <BarrasMeses datos={datos} promedio={promedio} />
    </Bloque>
  )
}
