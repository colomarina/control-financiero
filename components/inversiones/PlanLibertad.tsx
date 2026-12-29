import { formatoARS } from '@/lib/core/dinero'
import type { Mes } from '@/lib/core/fechas'
import { formatoUSD } from '@/lib/core/inversiones'
import { estadoDelPlan, PLAN_LIBERTAD } from '@/lib/core/libertad'
import { Barra, ConMontos } from '@/components/ds'
import { Seccion } from '@/components/Seccion'

const PRINCIPIOS: Array<[string, string]> = [
  ['Invertir todos los meses', 'También cuando el mercado baja.'],
  ['Reinvertir lo que paga', 'Dividendos, intereses y capital vuelven a trabajar.'],
  ['Diversificar', 'Distintas empresas, sectores y mercados, sobre todo con cedears.'],
  ['Fortalecer el núcleo', 'Primero lo diversificado, como SPY.'],
  ['Cuidar las concentraciones', 'SPY, QQQ, SMH y las tecnológicas repiten muchas empresas.'],
  ['Argentina, con moderación', 'Complementa la cartera, no la define.'],
  ['No vender por miedo', 'Se decide por fundamentos y objetivos, no por lo que pasó hoy.'],
  ['Comprar unidades enteras', 'Lo que alcanza de verdad con la plata disponible.'],
  ['Aumentar los aportes', 'Lo de hoy es el punto de partida.'],
]

const PASOS = [
  'Mirar la cartera y cuánto tengo de cada activo.',
  'Ver cómo está repartida y si algo pesa demasiado.',
  'Definir cuánta plata hay para invertir este mes.',
  'Elegir lo que más ayude a diversificar y a fortalecer el núcleo.',
  'Comprobar precios y cantidades.',
]

/** El objetivo de largo plazo y las reglas para llegar. Al pie y cerrado: se consulta antes de comprar. */
export function PlanLibertad({ valor, mes }: { valor: number; mes: Mes }) {
  const { pct, aniosQueFaltan, aporteMensual } = estadoDelPlan(valor, mes)
  const avance = `${(Math.round(pct * 10) / 10).toLocaleString('es-AR')}%`

  return (
    <Seccion titulo={`Mi plan: libertad financiera a los ${PLAN_LIBERTAD.edad}`} contador={avance}>
      <div className="gap-space-sm flex flex-col">
        <p className="text-headline-md text-on-surface">
          <ConMontos>{`${formatoUSD(valor)} de ${formatoUSD(PLAN_LIBERTAD.metaUsdCentavos)}`}</ConMontos>
        </p>
        <Barra porcentaje={pct} etiqueta="Avance hacia la meta" />
        <p className="text-body-md text-on-surface-variant max-w-prose">
          <ConMontos>
            {`Faltan unos ${aniosQueFaltan} años. La idea es vivir de las inversiones con ${formatoARS(PLAN_LIBERTAD.ingresoArsCentavos)} por mes, con el poder de compra de hoy.`}
          </ConMontos>
        </p>
        {aporteMensual !== null && aporteMensual > 0 && (
          <p className="text-body-md text-on-surface-variant max-w-prose">
            <ConMontos>
              {`Para llegar haría falta aportar en promedio unos ${formatoUSD(aporteMensual)} por mes, en dólares de hoy, si la cartera rinde 5% anual sobre la inflación. Ese rendimiento es un supuesto, no una promesa.`}
            </ConMontos>
          </p>
        )}
      </div>

      <div className="gap-space-lg grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="gap-space-sm flex flex-col">
          <h3 className="text-body-lg text-on-surface font-medium">Cómo invierto</h3>
          <ul className="gap-space-md grid lg:grid-cols-2">
            {PRINCIPIOS.map(([titulo, detalle]) => (
              <li key={titulo}>
                <p className="text-body-md text-on-surface">{titulo}</p>
                <p className="text-body-sm text-on-surface-variant">{detalle}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="gap-space-sm flex flex-col">
          <h3 className="text-body-lg text-on-surface font-medium">Antes de cada compra</h3>
          <ol className="gap-space-sm text-body-md text-on-surface-variant pl-space-lg flex list-decimal flex-col">
            {PASOS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </div>
      </div>
    </Seccion>
  )
}
