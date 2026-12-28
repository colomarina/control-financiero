'use client'

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatoARS, formatoCorto } from '@/lib/core/dinero'
import type { PuntoRecorrido } from '@/lib/core/recorrido'
import type { EstadoTope } from '@/lib/core/topes'
import { Privado } from '@/components/ds'

/** La línea sigue el semáforo del tope, como la barra. */
const COLOR: Record<EstadoTope, string> = {
  ok: 'var(--color-primary-container)',
  cerca: 'var(--color-tertiary)',
  excedido: 'var(--color-error)',
}

const ALTO = 288
const MARGEN = { top: 16, right: 88, bottom: 0, left: 0 }
const ALTO_EJE_X = 28
/** Separación mínima entre los dos rótulos de la derecha, en px. */
const AIRE = 36

const TEXTO = 'var(--color-on-surface-variant)'

function FilaGlobo({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <li className="gap-space-md flex justify-between">
      <span>{nombre}</span>
      <Privado>{valor}</Privado>
    </li>
  )
}

function Globo({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload?: PuntoRecorrido }>
}) {
  const p = payload?.[0]?.payload
  if (!active || !p) return null
  const valor = p.real ?? p.estimado
  return (
    <div className="bg-surface-container-high border-outline-variant p-space-sm rounded-lg border shadow-md">
      <p className="text-body-sm text-on-surface-variant">
        Día {p.dia}
        {p.real === null && ', estimado'}
      </p>
      {valor !== null && (
        <p className="text-label-numeric text-on-surface tabular-nums">
          <Privado>{`${p.real === null ? '~' : ''}${formatoARS(redondo(valor, p.real === null))}`}</Privado>
        </p>
      )}
      <ul className="text-body-sm text-on-surface-variant mt-1 tabular-nums">
        {p.real === null && p.rango && (
          <FilaGlobo
            nombre="Entre"
            valor={`${formatoCorto(p.rango[0])} y ${formatoCorto(p.rango[1])}`}
          />
        )}
        {p.habitual !== null && (
          <FilaGlobo nombre="Mes habitual" valor={formatoARS(redondo(p.habitual, true))} />
        )}
      </ul>
    </div>
  )
}

/** Una estimación no necesita centavos. */
function redondo(centavos: number, estimado: boolean): number {
  return estimado ? Math.round(centavos / 100) * 100 : centavos
}

/** Rótulo de dos renglones a la derecha del gráfico, alineado con su línea. */
function Rotulo({
  viewBox,
  arriba,
  abajo,
  corrimiento = 0,
  valorArriba = false,
}: {
  viewBox?: { x?: number; y?: number; width?: number }
  arriba: string
  abajo: string
  corrimiento?: number
  /** Cuál de los dos renglones es el importe (se tapa con el ojito). */
  valorArriba?: boolean
}) {
  const x = (viewBox?.x ?? 0) + (viewBox?.width ?? 0) + 10
  const y = (viewBox?.y ?? 0) + corrimiento
  return (
    <text x={x} y={y} fontSize={12} fill={TEXTO}>
      <tspan x={x} className={valorArriba ? 'dato-privado' : undefined} fill="var(--color-on-surface)">
        {arriba}
      </tspan>
      <tspan x={x} dy={14} className={valorArriba ? undefined : 'dato-privado'}>
        {abajo}
      </tspan>
    </text>
  )
}

/**
 * El recorrido del mes contra el tope. Una sola serie protagonista —este mes—
 * y el resto en gris, como contexto: el mes habitual y el tope.
 *
 * El detalle de cada día está en el globo, que también responde a las flechas
 * del teclado (`accessibilityLayer`, activo por defecto en Recharts 3).
 */
export function GraficoRecorrido({
  puntos,
  tope,
  estado,
  cierre,
}: {
  puntos: PuntoRecorrido[]
  tope: number
  estado: EstadoTope
  /** El cierre normal. `null` si todavía no se puede proyectar. */
  cierre: number | null
}) {
  const color = COLOR[estado]
  const ultimo = puntos.length
  const hoy = puntos.findLast((p) => p.real !== null)
  const maximo =
    Math.max(tope, 1, ...puntos.flatMap((p) => [p.real ?? 0, p.habitual ?? 0, p.rango?.[1] ?? 0])) *
    1.08

  // El rótulo del cierre se corre si cae encima del rótulo del tope.
  const alto = ALTO - MARGEN.top - MARGEN.bottom - ALTO_EJE_X
  const separacion = cierre === null || tope <= 0 ? AIRE : ((tope - cierre) / maximo) * alto
  const corrimiento =
    Math.abs(separacion) >= AIRE ? 0 : separacion >= 0 ? AIRE - separacion : -AIRE - separacion

  return (
    <ResponsiveContainer width="100%" height={ALTO}>
      <ComposedChart data={puntos} margin={MARGEN}>
        <CartesianGrid
          vertical={false}
          syncWithTicks
          strokeDasharray="0"
          stroke="var(--color-surface-container-highest)"
        />
        <XAxis
          dataKey="dia"
          type="number"
          domain={[1, ultimo]}
          ticks={[1, 5, 10, 15, 20, 25, ultimo]}
          interval={0}
          height={ALTO_EJE_X}
          tickLine={false}
          axisLine={false}
          tick={{ fill: TEXTO, fontSize: 12 }}
        />
        <YAxis
          domain={[0, maximo]}
          ticks={marcas(maximo)}
          tickFormatter={formatoCorto}
          width={68}
          tickLine={false}
          axisLine={false}
          // La clase va en la marca: en el eje no llega a los textos, que Recharts
          // dibuja en otra capa.
          tick={{ fill: TEXTO, fontSize: 12, className: 'dato-privado' }}
        />
        <Tooltip
          content={<Globo />}
          cursor={{ stroke: TEXTO, strokeOpacity: 0.5 }}
          isAnimationActive={false}
        />

        <Area
          dataKey="rango"
          stroke="none"
          fill={color}
          fillOpacity={0.22}
          activeDot={false}
          isAnimationActive={false}
        />
        <Line
          dataKey="habitual"
          stroke="var(--color-outline)"
          strokeWidth={1.5}
          dot={false}
          activeDot={false}
          isAnimationActive={false}
        />
        <Line
          dataKey="estimado"
          stroke={color}
          strokeOpacity={0.6}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, fill: color }}
          isAnimationActive={false}
        />
        {tope > 0 && (
          <ReferenceLine
            y={tope}
            stroke={TEXTO}
            strokeWidth={1.5}
            strokeDasharray="6 4"
            label={<Rotulo arriba="Tope" abajo={formatoCorto(tope)} />}
          />
        )}
        {/* La única animación de la pantalla. Recharts la apaga sola si el
            sistema pide movimiento reducido. */}
        <Area
          dataKey="real"
          stroke={color}
          strokeWidth={2.5}
          strokeLinejoin="round"
          fill={color}
          fillOpacity={0.1}
          dot={false}
          activeDot={{ r: 5, fill: color, stroke: 'var(--color-surface-container)', strokeWidth: 2 }}
          animationDuration={700}
        />
        {hoy && hoy.real !== null && (
          <ReferenceDot
            x={hoy.dia}
            y={hoy.real}
            r={5}
            fill={color}
            stroke="var(--color-surface-container)"
            strokeWidth={2}
            label={{ value: 'Hoy', position: 'top', fill: 'var(--color-on-surface)', fontSize: 12 }}
          />
        )}
        {cierre !== null && (
          <ReferenceDot
            x={ultimo}
            y={cierre}
            r={0}
            label={
              <Rotulo
                arriba={`~${formatoCorto(cierre)}`}
                abajo="al cierre"
                corrimiento={corrimiento}
                valorArriba
              />
            }
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  )
}

/** Cuatro o cinco marcas redondas para el eje (1, 2 o 5 por una potencia de 10). */
function marcas(maximo: number): number[] {
  const crudo = maximo / 5
  const potencia = 10 ** Math.floor(Math.log10(crudo))
  const paso = [1, 2, 5, 10].map((x) => x * potencia).find((x) => x >= crudo)!
  return Array.from({ length: Math.floor(maximo / paso) + 1 }, (_, i) => i * paso)
}
