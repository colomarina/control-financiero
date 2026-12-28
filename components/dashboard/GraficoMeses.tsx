'use client'

import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { PuntoEvolucion } from '@/lib/core/historial'
import { formatoCorto } from '@/lib/core/dinero'
import { GloboMes, etiquetaCorta } from '@/components/GraficoEvolucion'

const TEXTO = 'var(--color-on-surface-variant)'

function RotuloPromedio({
  viewBox,
  promedio,
}: {
  viewBox?: { x?: number; y?: number; width?: number }
  promedio: number
}) {
  const x = (viewBox?.x ?? 0) + (viewBox?.width ?? 0) + 10
  return (
    <text x={x} y={viewBox?.y} fontSize={12} fill={TEXTO}>
      <tspan x={x}>Promedio</tspan>
      <tspan x={x} dy={14} className="dato-privado">
        {formatoCorto(promedio)}
      </tspan>
    </text>
  )
}

/**
 * Los últimos meses contra el promedio. Una sola serie, como
 * `GraficoEvolucion`; el mes en curso va en gris porque está incompleto.
 */
export function GraficoMeses({ datos, promedio }: { datos: PuntoEvolucion[]; promedio: number }) {
  return (
    <ResponsiveContainer width="100%" height={248}>
      <BarChart data={datos} margin={{ top: 24, right: 76, bottom: 0, left: 0 }}>
        <XAxis
          dataKey="mes"
          tickFormatter={etiquetaCorta}
          tickLine={false}
          axisLine={{ stroke: 'var(--color-surface-container-highest)' }}
          tick={{ fill: TEXTO, fontSize: 12 }}
        />
        <YAxis hide domain={[0, (max: number) => Math.max(max, promedio)]} />
        <Tooltip
          content={<GloboMes />}
          cursor={{ fill: 'var(--color-surface-container-high)' }}
          isAnimationActive={false}
        />
        {promedio > 0 && (
          <ReferenceLine
            y={promedio}
            stroke={TEXTO}
            strokeWidth={1.5}
            strokeDasharray="6 4"
            label={<RotuloPromedio promedio={promedio} />}
          />
        )}
        <Bar dataKey="total" maxBarSize={28} radius={[4, 4, 0, 0]} isAnimationActive={false}>
          {datos.map((p) => (
            <Cell
              key={p.mes}
              fill={p.enCurso ? 'var(--color-outline)' : 'var(--color-primary-container)'}
              fillOpacity={p.enCurso ? 0.6 : 1}
            />
          ))}
          <LabelList
            dataKey="total"
            position="top"
            className="dato-privado"
            // Espacio duro: con uno común Recharts parte "$1,76 M" en dos.
            formatter={(v) => formatoCorto(Number(v)).replace(' ', '\u00a0')}
            // El borde del color de la card despega el número de la línea
            // del promedio cuando se cruzan.
            style={{
              fill: 'var(--color-on-surface)',
              fontSize: 12,
              stroke: 'var(--color-surface-container)',
              strokeWidth: 6,
              paintOrder: 'stroke',
            }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
