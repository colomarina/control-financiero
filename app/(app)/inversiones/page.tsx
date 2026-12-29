import type { ReactNode } from 'react'
import { getComercios } from '@/lib/db/comercios'
import { getConfig } from '@/lib/db/config'
import { getComprasEnCuotas } from '@/lib/db/cuotas'
import { getOperaciones } from '@/lib/db/inversiones'
import { getMovimientosDesde } from '@/lib/db/movimientos'
import { getPlanDelMes } from '@/lib/db/presupuesto'
import { cuotasEntre } from '@/lib/core/cuotas'
import { diaDe, fechaCorta, hoyISO, horaEnZona, mesActual, mesDe, nombreMes, sumarMeses } from '@/lib/core/fechas'
import {
  calcularCartera,
  cobrosPendientes,
  gastoMensualSinInversion,
  inversionDelMes,
  tenencias,
} from '@/lib/core/inversiones'
import { preciosActuales } from '@/lib/precios'
import { BotonPrivado } from '@/components/BotonPrivado'
import { Banner, Card, botonSecundario } from '@/components/ds'
import { Icono } from '@/components/Icono'
import { LinkConEstado } from '@/components/LinkConEstado'
import { VistaInversiones } from '@/components/inversiones/VistaInversiones'
import { cn } from '@/lib/utils'

/**
 * Inversiones: cuánto se construyó, qué significa y en qué está. Se mira una
 * vez por mes, así que alcanza con precios de la última hora.
 */
export default async function InversionesPage() {
  const operaciones = await getOperaciones()
  if (operaciones.length === 0) {
    return (
      <Marco>
        <Card>
          <h2 className="text-headline-sm text-on-surface">Todavía no cargaste nada</h2>
          <p className="text-body-md text-on-surface-variant">
            Cargá tu primera compra y acá vas a ver cuánto pusiste, cuánto vale y en qué está.
          </p>
        </Card>
      </Marco>
    )
  }

  const mes = mesActual()
  const config = await getConfig()
  const desde = sumarMeses(mes, -config.mesesHistorico)
  const [mercado, movs, compras, plan, comercios] = await Promise.all([
    preciosActuales(tenencias(operaciones)),
    getMovimientosDesde(desde),
    getComprasEnCuotas(),
    getPlanDelMes(mes),
    getComercios(),
  ])

  if (mercado.mepCentavos === null) {
    return (
      <Marco>
        <Banner icono="cloud_off">
          No pude conseguir la cotización del dólar, y sin eso no puedo mostrar cuánto vale. Probá de
          nuevo en un rato.
        </Banner>
      </Marco>
    )
  }

  const consultado = mercado.consultadoEn && new Date(mercado.consultadoEn)
  return (
    <Marco
      detalle={
        consultado && `Precios del ${fechaCorta(hoyISO(consultado))}, ${horaEnZona(consultado)}`
      }
    >
      <VistaInversiones
        mes={mes}
        cartera={calcularCartera(operaciones, mercado.precios, mercado.mepCentavos)}
        mepCentavos={mercado.mepCentavos}
        precios={mercado.precios}
        operaciones={operaciones}
        // El gasto promedio, con cuotas; lo invertido, solo movimientos reales.
        gastoMensual={gastoMensualSinInversion(
          [...movs, ...cuotasEntre(compras, desde, mes)],
          mes,
          config.mesesHistorico,
        )}
        {...inversionDelMes({ movsReales: movs, plan, comercios, mes })}
        saltos={mercado.saltos}
        cobros={cobrosPendientes(operaciones, hoyISO()).map(({ ticker, fecha }) => ({
          ticker,
          texto: `${ticker} pagó el ${diaDe(fecha)} de ${nombreMes(mesDe(fecha)).split(' ')[0].toLowerCase()}. ¿Ya lo cobraste?`,
        }))}
      />
    </Marco>
  )
}

function Marco({ detalle, children }: { detalle?: string | null; children: ReactNode }) {
  // En el celular se ve "Cargar": con el texto entero, el título y la hora de
  // los precios quedaban apretados. El nombre completo sigue para el lector.
  const cargar = (
    <span>
      Cargar<span className="max-lg:sr-only"> compra</span>
    </span>
  )

  return (
    <div
      data-ancho="completo"
      className="zona-privada gap-space-md mx-auto flex w-full max-w-[70rem] flex-col"
    >
      <header className="gap-space-sm flex items-center">
        <div className="min-w-0 flex-1">
          <h1 className="text-headline-lg-mobile text-on-surface">Inversiones</h1>
          {detalle && <p className="text-body-sm text-on-surface-variant">{detalle}</p>}
        </div>
        <BotonPrivado />
        <LinkConEstado
          href="/inversiones/cargar"
          className={cn(botonSecundario, 'gap-space-xs text-body-md flex min-h-11 shrink-0 items-center')}
          pendiente={
            <>
              <Icono nombre="progress_activity" className="animate-spin text-[20px]" />
              {cargar}
            </>
          }
        >
          <Icono nombre="add" className="text-[20px]" />
          {cargar}
        </LinkConEstado>
      </header>
      {children}
    </div>
  )
}
