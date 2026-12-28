'use client'

import dynamic from 'next/dynamic'
import { formatoARS } from '@/lib/core/dinero'
import { nombreMes } from '@/lib/core/fechas'
import type { PuntoEvolucion } from '@/lib/core/historial'
import { Esqueleto } from '@/components/ds'
import { useEsDesktop } from '@/components/useEsDesktop'
import { Bloque } from '@/components/dashboard/Bloque'

const GraficoMeses = dynamic(
  () => import('@/components/dashboard/GraficoMeses').then((m) => m.GraficoMeses),
  { ssr: false, loading: () => <Esqueleto className="h-62 w-full" /> },
)

export function Evolucion({ datos, promedio }: { datos: PuntoEvolucion[]; promedio: number }) {
  const esDesktop = useEsDesktop()
  return (
    <Bloque titulo="Evolución mes a mes" ver={{ href: '/historial', texto: 'Ver historial' }}>
      <p className="text-body-sm text-on-surface-variant">
        Gasto total de cada mes. El mes en curso va en gris y no entra al promedio.
      </p>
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
    </Bloque>
  )
}
