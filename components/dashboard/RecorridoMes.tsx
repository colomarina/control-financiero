'use client'

import dynamic from 'next/dynamic'
import { useState, type ReactNode } from 'react'
import { formatoARS } from '@/lib/core/dinero'
import type { Prediccion } from '@/lib/core/prediccion'
import type { PuntoRecorrido } from '@/lib/core/recorrido'
import type { LineaTarjeta } from '@/lib/core/tarjetas'
import type { ResumenTope } from '@/lib/core/topes'
import { LEYENDA_TOPE, TONO_TOPE } from '@/components/BarraTope'
import { Badge, Barra, ConMontos, Esqueleto, Monto, MontoHero } from '@/components/ds'
import { Icono } from '@/components/Icono'
import { LogoRed } from '@/components/LogoRed'
import { useEsDesktop } from '@/components/useEsDesktop'
import { Bloque } from '@/components/dashboard/Bloque'
import { cn } from '@/lib/utils'

const GraficoRecorrido = dynamic(
  () => import('@/components/dashboard/GraficoRecorrido').then((m) => m.GraficoRecorrido),
  { ssr: false, loading: () => <Esqueleto className="h-72 w-full" /> },
)

export interface TopeDelMes {
  id: 'tarjeta' | 'efectivo'
  titulo: string
  resumen: ResumenTope
  porDia: number
  prediccion: Prediccion
  sePasa: boolean
  fijosPendientes: number
  /** "Tele $900.000": las compras grandes que no entran al ritmo. */
  puntuales: string[]
  desglose: LineaTarjeta[]
  puntos: PuntoRecorrido[]
}

/** Sin centavos: en una estimación son ruido. */
const estimado = (centavos: number) => formatoARS(Math.round(centavos / 100) * 100)

/** El cierre estimado, en palabras. Lo que en el celular es su propia card. */
function Cierre({ tope }: { tope: TopeDelMes }) {
  const { prediccion: p, sePasa, resumen, fijosPendientes, puntuales } = tope
  if (p.status === 'temprano') {
    return <p className="text-body-md text-on-surface-variant">{p.mensaje}</p>
  }

  const cierre = `~${estimado(p.normal)}`
  const detalle = [
    `Entre ${estimado(p.optimista)} y ${estimado(p.pesimista)}, a unos ${estimado(p.ritmoDiario)} por día.`,
    fijosPendientes > 0 && `Incluye ${formatoARS(fijosPendientes)} de fijos sin pagar.`,
    p.puntualesEsperados > 0 &&
      `Suma ~${estimado(p.puntualesEsperados)} de compras grandes que solés hacer.`,
    puntuales.length > 0 &&
      `Compras puntuales, fuera del ritmo: ${puntuales.slice(0, 2).join(', ')}${
        puntuales.length > 2 ? ` y ${puntuales.length - 2} más` : ''
      }.`,
  ].filter(Boolean)

  return (
    <div className="gap-space-xs flex flex-col">
      <p className={cn('text-body-lg', sePasa ? 'text-tertiary' : 'text-on-surface')}>
        <ConMontos>
          {sePasa
            ? `A este ritmo te pasás del tope: cerrás en ${cierre}.`
            : `A este ritmo cerrás en ${cierre}${resumen.tope > 0 ? ', dentro del tope' : ''}.`}
        </ConMontos>
      </p>
      <p className="text-body-sm text-on-surface-variant max-w-[80ch]">
        <ConMontos>{detalle.join(' ')}</ConMontos>
      </p>
    </div>
  )
}

function Referencia({ clase, children }: { clase: string; children: ReactNode }) {
  return (
    <li className="gap-space-sm flex items-center">
      <span aria-hidden className={cn('w-4 rounded-sm', clase)} />
      {children}
    </li>
  )
}

/** El color de la línea en la leyenda: el mismo semáforo que el gráfico. */
const TRAZO = { ok: 'bg-primary-container', cerca: 'bg-tertiary', excedido: 'bg-error' }

function BotonTope({
  tope,
  elegido,
  onElegir,
}: {
  tope: TopeDelMes
  elegido: boolean
  onElegir: () => void
}) {
  const { estado, porcentajeBarra, restante, tope: limite } = tope.resumen
  const conTope = limite > 0
  return (
    <button
      type="button"
      onClick={onElegir}
      aria-pressed={elegido}
      className={cn(
        'p-space-md gap-space-sm flex flex-1 flex-col justify-center rounded-xl text-left shadow-md transition-colors',
        'focus-visible:ring-primary outline-none focus-visible:ring-2',
        elegido
          ? 'bg-surface-container-high'
          : 'bg-surface-container hover:bg-surface-container-high',
      )}
    >
      <span className="gap-space-sm flex w-full items-center">
        <span
          className={cn(
            'text-headline-sm flex-1',
            elegido ? 'text-primary' : 'text-on-surface',
          )}
        >
          {tope.titulo}
        </span>
        {conTope && (
          <span className="text-body-sm text-on-surface-variant tabular-nums">
            {Math.round(porcentajeBarra)}% del tope
          </span>
        )}
      </span>
      {conTope && (
        <Barra
          porcentaje={porcentajeBarra}
          tono={TONO_TOPE[estado]}
          etiqueta={`${tope.titulo}: ${Math.round(porcentajeBarra)}% del tope`}
        />
      )}
      <span className="text-body-md text-on-surface-variant">
        <ConMontos>
          {!conTope
            ? 'Sin tope configurado'
            : restante < 0
              ? `Te pasaste ${formatoARS(-restante)}`
              : `Quedan ${formatoARS(restante)}. Podés gastar ${estimado(tope.porDia)} por día`}
        </ConMontos>
      </span>
    </button>
  )
}

/**
 * La primera fila del dashboard: cómo viene el mes. El gráfico muestra un tope
 * por vez y los botones del costado eligen cuál.
 */
export function RecorridoMes({ topes, meta }: { topes: TopeDelMes[]; meta?: ReactNode }) {
  const [elegido, setElegido] = useState<TopeDelMes['id']>('tarjeta')
  const esDesktop = useEsDesktop()
  const tope = topes.find((t) => t.id === elegido) ?? topes[0]
  const { gastado, tope: limite, estado } = tope.resumen
  const proyecta = tope.prediccion.status === 'proyeccion'

  return (
    <div className="gap-space-md grid xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Bloque
        titulo={tope.titulo}
        // "Vas bien" al lado de "te pasás del tope" se contradice: ahí habla la frase.
        extra={
          limite > 0 &&
          !(estado === 'ok' && tope.sePasa) && (
            <Badge tono={TONO_TOPE[estado]}>{LEYENDA_TOPE[estado]}</Badge>
          )
        }
      >
        <div className="gap-space-sm flex items-baseline">
          <MontoHero>{formatoARS(gastado)}</MontoHero>
          {limite > 0 && (
            <span className="text-body-lg text-on-surface-variant">
              <ConMontos>{`de ${formatoARS(limite)}`}</ConMontos>
            </span>
          )}
        </div>
        <Cierre tope={tope} />

        <figure className="gap-space-sm flex flex-col">
          <div className="h-72">
            {esDesktop && (
              <GraficoRecorrido
                // Remontar al cambiar de tope vuelve a dibujar la línea.
                key={tope.id}
                puntos={tope.puntos}
                tope={limite}
                estado={estado}
                cierre={tope.prediccion.status === 'proyeccion' ? tope.prediccion.normal : null}
              />
            )}
          </div>
          <figcaption>
            <ul className="gap-x-space-lg gap-y-space-xs text-body-sm text-on-surface-variant flex flex-wrap">
              <Referencia clase={cn('h-0.5', TRAZO[estado])}>Este mes</Referencia>
              {tope.puntos[0]?.habitual !== null && (
                <Referencia clase="bg-outline h-0.5">Un mes habitual</Referencia>
              )}
              {proyecta && (
                <Referencia clase={cn('h-2.5 opacity-30', TRAZO[estado])}>
                  Cierre estimado
                </Referencia>
              )}
            </ul>
          </figcaption>
        </figure>

        {tope.desglose.length > 0 && (
          <ul className="border-outline-variant pt-space-md gap-x-space-xl gap-y-space-sm flex flex-wrap border-t">
            {tope.desglose.map((l) => (
              <li key={l.nombre} className="gap-space-sm flex items-center">
                {l.red ? (
                  <LogoRed red={l.red} ancho={32} />
                ) : (
                  <Icono nombre="credit_card" className="text-on-surface-variant text-[20px]" />
                )}
                <span className="flex flex-col">
                  <span className="text-body-sm text-on-surface-variant">{l.nombre}</span>
                  <Monto>{formatoARS(l.total)}</Monto>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Bloque>

      <div className="gap-space-md grid auto-cols-fr grid-flow-col xl:flex xl:flex-col">
        {topes.map((t) => (
          <BotonTope
            key={t.id}
            tope={t}
            elegido={t.id === tope.id}
            onElegir={() => setElegido(t.id)}
          />
        ))}
        {meta}
      </div>
    </div>
  )
}
