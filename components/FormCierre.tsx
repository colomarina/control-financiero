'use client'

import { useRef, useState, useTransition, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { cerrarMes, deshacerCierre } from '@/app/actions/cierre'
import { problemaDeMonto, type LineaCierre } from '@/lib/core/cierre'
import { formatoARS, parsearImporte, sumar } from '@/lib/core/dinero'
import { fechaCorta, nombreMesSolo } from '@/lib/core/fechas'
import { usaTarjeta } from '@/lib/core/tarjetas'
import {
  ETIQUETA_FORMA_PAGO,
  FORMAS_PAGO,
  formaPagoSchema,
  type FormaPago,
} from '@/lib/schemas/movimiento'
import type { Tarjeta } from '@/lib/schemas/tarjeta'
import { CampoSelect } from '@/components/CampoSelect'
import {
  Card,
  Monto,
  Separador,
  botonPrimario,
  botonSecundario,
  campo,
  etiqueta,
} from '@/components/ds'
import { Icono } from '@/components/Icono'
import { cn } from '@/lib/utils'

/** Una línea por cerrar, con el id que va a tener su movimiento. */
export type LineaConId = LineaCierre & { id: string }

type Edicion = {
  marcada: boolean
  abierta: boolean
  /** Como se tipea: "20.000". */
  monto: string
  formaPago: FormaPago | null
  tarjetaId: string | null
}

const sinSigno = (centavos: number) => formatoARS(centavos).replace('$', '')

const OPCIONES_FORMA = FORMAS_PAGO.map((f) => ({ valor: f, etiqueta: ETIQUETA_FORMA_PAGO[f] }))

/** Lo que se ofrece a un toque cuando el comercio no tiene historia. */
const FORMAS_RAPIDAS: FormaPago[] = ['efectivo', 'transferencia']

/** Cuánto queda a mano el "Deshacer". */
const MS_DESHACER = 10_000

const rutaPresupuesto = (mes: string) => `/presupuesto?mes=${mes}`

/**
 * Cargar lo que se gastó y no se anotó, de una línea o de todas.
 *
 * Los datos se congelan al montar. Al guardar se revalida toda la app y esta
 * página vuelve a llegar ya sin líneas: con las props vivas se vería "No queda
 * nada para cerrar" un instante antes de volver a Presupuesto. También es lo
 * que deja fijos los ids: reintentar manda los mismos y no duplica.
 */
export function FormCierre(props: {
  mes: string
  fecha: string
  esHoy: boolean
  /** Se entró por "Ya lo gasté": una línea, sin casilla. */
  sola: boolean
  lineas: LineaConId[]
  tarjetas: Tarjeta[]
}) {
  const [{ mes, fecha, esHoy, sola, lineas, tarjetas }] = useState(props)
  const router = useRouter()
  const [pendiente, startTransition] = useTransition()
  const [saliendo, setSaliendo] = useState(false)
  // El botón se deshabilita recién en el próximo render, y dos toques seguidos
  // llegan antes. El server no duplica, pero saldrían dos avisos iguales.
  const enviando = useRef(false)
  const [ediciones, setEdiciones] = useState<Record<string, Edicion>>(() =>
    Object.fromEntries(
      lineas.map((l) => [
        l.id,
        {
          // Con una cuota ese mes puede estar ya pagada: la marca el usuario.
          // Si entró por esa línea, ya la eligió.
          marcada: sola || !l.conCuota,
          abierta: false,
          monto: sinSigno(l.falta),
          formaPago: l.formaPago,
          tarjetaId: l.tarjetaId,
        },
      ]),
    ),
  )

  const titulo = sola && lineas.length === 1 ? lineas[0].comercio : `Cerrar ${nombreMesSolo(mes)}`

  if (lineas.length === 0) {
    return (
      <MarcoCierre mes={mes} titulo={titulo}>
        <NadaParaCerrar
          mes={mes}
          icono="task_alt"
          titulo="No queda nada para cerrar"
          detalle={
            sola
              ? 'A esa línea del plan no le queda plata.'
              : `Ninguna línea de ${nombreMesSolo(mes)} tiene plata sin gastar.`
          }
        />
      </MarcoCierre>
    )
  }

  const editar = (id: string, cambio: Partial<Edicion>) =>
    setEdiciones((e) => ({ ...e, [id]: { ...e[id], ...cambio } }))

  const necesitaTarjeta = (e: Edicion) =>
    e.formaPago !== null &&
    usaTarjeta(e.formaPago) &&
    tarjetas.length > 0 &&
    !tarjetas.some((t) => t.id === e.tarjetaId)

  const marcadas = lineas
    .map((l) => ({ l, e: ediciones[l.id], centavos: parsearImporte(ediciones[l.id].monto) }))
    .filter(({ e }) => e.marcada)
  const sinForma = marcadas.filter(({ e }) => e.formaPago === null).length
  const sinTarjeta = marcadas.some(({ e }) => necesitaTarjeta(e))
  const conProblema = marcadas.some(({ l, centavos }) => problemaDeMonto(centavos, l.falta) !== null)
  const total = formatoARS(sumar(...marcadas.map(({ centavos }) => centavos ?? 0)))

  const ocupado = pendiente || saliendo
  const bloqueo =
    marcadas.length === 0
      ? 'Marcá al menos una línea'
      : sinForma > 0
        ? `Falta elegir ${sinForma === 1 ? '1 forma de pago' : `${sinForma} formas de pago`}`
        : sinTarjeta
          ? 'Falta elegir una tarjeta'
          : conProblema
            ? 'Revisá los montos'
            : null

  function deshacer(ids: string[]) {
    void deshacerCierre(ids).then(
      (r) => (r.ok ? toast.success(r.mensaje) : toast.error(r.error)),
      () => toast.error('No pude deshacerlo. Los gastos siguen cargados.'),
    )
  }

  function cargar() {
    if (ocupado || bloqueo || enviando.current) return
    enviando.current = true
    startTransition(async () => {
      let r
      try {
        r = await cerrarMes({
          mes,
          gastos: marcadas.map(({ l, e, centavos }) => ({
            id: l.id,
            comercioId: l.comercioId,
            importeCentavos: centavos,
            formaPago: e.formaPago,
            tarjetaId: e.formaPago && usaTarjeta(e.formaPago) ? e.tarjetaId : null,
          })),
        })
      } catch {
        // Se cortó la conexión y no se sabe si llegó. Reintentar es seguro.
        enviando.current = false
        toast.error('No pude confirmar la carga. Probá de nuevo: no se duplica.')
        return
      }
      if (!r.ok) {
        enviando.current = false
        toast.error(r.error)
        return
      }
      const { ids } = r
      setSaliendo(true)
      toast.success(r.mensaje, {
        duration: MS_DESHACER,
        action: { label: 'Deshacer', onClick: () => deshacer(ids) },
        actionButtonStyle: { background: 'transparent', color: 'var(--primary)' },
      })
      router.replace(rutaPresupuesto(mes))
    })
  }

  const cuando = `con fecha ${esHoy ? 'de hoy, ' : ''}${fechaCorta(fecha)}`

  return (
    <MarcoCierre
      mes={mes}
      titulo={titulo}
      ancha={!sola}
      bajada={
        sola
          ? `Gastaste ${formatoARS(lineas[0].real)} de ${formatoARS(lineas[0].planeado)}. Se carga ${cuando}.`
          : `Desmarcá lo que no gastaste. Se carga todo ${cuando}.`
      }
    >
      <form action={cargar} className="gap-space-lg flex flex-col">
        <Card className={sola ? undefined : 'p-space-sm gap-0'}>
          {lineas.map((l, i) => {
            const e = ediciones[l.id]
            const campos = (
              <CamposLinea
                linea={l}
                edicion={e}
                tarjetas={tarjetas}
                enFila={!sola}
                onCambio={(c) => editar(l.id, c)}
              />
            )
            if (sola) {
              return (
                <div key={l.id} className="gap-space-sm flex flex-col">
                  {l.conCuota && <AvisoCuota />}
                  {campos}
                </div>
              )
            }
            return (
              <div key={l.id}>
                {i > 0 && <Separador />}
                <FilaCierre linea={l} edicion={e} tarjetas={tarjetas} onCambio={(c) => editar(l.id, c)}>
                  {campos}
                </FilaCierre>
              </div>
            )
          })}
        </Card>

        {/* En el celular ocupa el lugar de la bottom-nav (`data-tarea`). */}
        <div className="border-surface-container-high bg-surface-container-low pb-safe fixed inset-x-0 bottom-0 z-40 border-t lg:static lg:border-0 lg:bg-transparent">
          <div className="px-margin-mobile mx-auto max-w-md py-3 lg:max-w-none lg:p-0">
            <button
              type="submit"
              disabled={ocupado || bloqueo !== null}
              className={cn(
                botonPrimario,
                'tabular-nums',
                bloqueo && 'bg-surface-container-high text-on-surface-variant disabled:opacity-100',
                !sola && 'lg:ml-auto lg:w-80',
              )}
            >
              {ocupado ? (
                <>
                  <Icono nombre="progress_activity" className="animate-spin text-[20px]" />
                  Cargando…
                </>
              ) : (
                (bloqueo ??
                (sola
                  ? `Cargar ${total}`
                  : `Cargar ${marcadas.length === 1 ? '1 gasto' : `${marcadas.length} gastos`} · ${total}`))
              )}
            </button>
          </div>
        </div>
      </form>
    </MarcoCierre>
  )
}

/**
 * Una línea de la lista. En el celular se abre para editarla; desde `lg` los
 * campos están siempre a la vista, al lado del nombre.
 */
function FilaCierre({
  linea,
  edicion: e,
  tarjetas,
  onCambio,
  children,
}: {
  linea: LineaConId
  edicion: Edicion
  tarjetas: Tarjeta[]
  onCambio: (c: Partial<Edicion>) => void
  children: ReactNode
}) {
  const centavos = parsearImporte(e.monto)
  const faltaForma = e.marcada && e.formaPago === null
  const comoSePago =
    e.formaPago === null
      ? 'Elegí cómo pagaste'
      : ((usaTarjeta(e.formaPago) && tarjetas.find((t) => t.id === e.tarjetaId)?.nombre) ||
        ETIQUETA_FORMA_PAGO[e.formaPago])

  const nombre = (
    <span
      className={cn(
        'text-body-md block truncate',
        e.marcada ? 'text-on-surface' : 'text-on-surface-variant',
      )}
    >
      {linea.comercio}
    </span>
  )

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-center lg:py-1">
      <div className="flex items-center">
        <button
          type="button"
          role="checkbox"
          aria-checked={e.marcada}
          aria-label={`Cargar ${linea.comercio}`}
          onClick={() => onCambio({ marcada: !e.marcada })}
          className="focus-visible:ring-primary grid h-[52px] w-11 shrink-0 touch-manipulation place-items-center rounded-lg outline-none focus-visible:ring-2"
        >
          <span
            className={cn(
              'relative size-[22px] rounded-md border-2 transition-colors',
              e.marcada ? 'border-primary bg-primary text-on-primary' : 'border-outline',
            )}
          >
            {/* El `!` hace falta: ver "Los íconos salen todos a 24 px" en PENDIENTES. */}
            {e.marcada && <Icono nombre="check" className="absolute inset-0 text-[18px]!" />}
          </span>
        </button>

        <button
          type="button"
          aria-expanded={e.abierta}
          onClick={() => onCambio({ abierta: !e.abierta })}
          className="gap-space-sm pr-space-sm active:bg-surface-container-high focus-visible:ring-primary flex min-w-0 flex-1 items-center rounded-lg py-2 text-left outline-none focus-visible:ring-2 lg:hidden"
        >
          <span className="min-w-0 flex-1">
            {nombre}
            {linea.conCuota ? (
              <AvisoCuota />
            ) : (
              <span
                className={cn(
                  'text-body-sm block truncate',
                  faltaForma ? 'text-tertiary' : 'text-on-surface-variant',
                )}
              >
                {comoSePago}
              </span>
            )}
          </span>
          <Monto className={cn('shrink-0', !e.marcada && 'text-on-surface-variant')}>
            {centavos === null ? '—' : formatoARS(centavos)}
          </Monto>
          <Icono
            nombre="expand_more"
            className={cn(
              'text-on-surface-variant shrink-0 text-[20px] transition-transform',
              e.abierta && 'rotate-180',
            )}
          />
        </button>

        <div className="hidden min-w-0 flex-1 lg:block">
          {nombre}
          {linea.conCuota && <AvisoCuota />}
        </div>
      </div>

      {faltaForma && !e.abierta && (
        <div className="gap-space-sm pr-space-sm flex pb-3 pl-11 lg:hidden">
          {FORMAS_RAPIDAS.map((f) => (
            <button
              key={f}
              type="button"
              aria-label={`${ETIQUETA_FORMA_PAGO[f]} en ${linea.comercio}`}
              onClick={() => onCambio({ formaPago: f })}
              className={cn(botonSecundario, 'text-body-md min-h-11 flex-auto touch-manipulation px-3')}
            >
              {ETIQUETA_FORMA_PAGO[f]}
            </button>
          ))}
          <button
            type="button"
            aria-label={`Otra forma de pago en ${linea.comercio}`}
            onClick={() => onCambio({ abierta: true })}
            className={cn(botonSecundario, 'text-body-md min-h-11 flex-auto touch-manipulation px-3')}
          >
            Otra
          </button>
        </div>
      )}

      <div className={cn('pr-space-sm pb-3 pl-11 lg:block lg:py-1 lg:pl-0', !e.abierta && 'hidden')}>
        {children}
      </div>
    </div>
  )
}

/** Monto, forma de pago y tarjeta de una línea. Son los mismos en las dos entradas. */
function CamposLinea({
  linea,
  edicion: e,
  tarjetas,
  enFila,
  onCambio,
}: {
  linea: LineaConId
  edicion: Edicion
  tarjetas: Tarjeta[]
  /** En la lista: lado a lado, y en desktop sin etiquetas, con el monto al final. */
  enFila: boolean
  onCambio: (c: Partial<Edicion>) => void
}) {
  const centavos = parsearImporte(e.monto)
  const problema = e.marcada ? problemaDeMonto(centavos, linea.falta) : null
  const resto = problema === null && centavos !== null ? linea.falta - centavos : 0
  const rotulo = cn(etiqueta, enFila && 'lg:sr-only')
  const idMonto = `monto-${linea.id}`

  return (
    <div className={cn('gap-space-sm grid', enFila && 'grid-cols-[2fr_3fr] lg:grid-cols-[3fr_2fr]')}>
      <div className={cn('gap-space-xs flex min-w-0 flex-col', enFila && 'lg:order-2')}>
        <label htmlFor={idMonto} className={rotulo}>
          Monto<span className="sr-only"> de {linea.comercio}</span>
        </label>
        <input
          id={idMonto}
          inputMode="decimal"
          autoComplete="off"
          value={e.monto}
          onChange={(ev) => onCambio({ monto: ev.target.value })}
          // Enter cierra el teclado: no manda el cierre a medio revisar.
          onKeyDown={(ev) => {
            if (ev.key === 'Enter') {
              ev.preventDefault()
              ev.currentTarget.blur()
            }
          }}
          aria-invalid={problema !== null}
          aria-describedby={problema || resto > 0 ? `${idMonto}-nota` : undefined}
          className={cn(campo, 'grow tabular-nums', enFila && 'lg:text-right', problema && 'border-error')}
        />
      </div>

      <div className={cn('gap-space-xs flex min-w-0 flex-col', enFila && 'lg:order-1')}>
        <span className={rotulo}>Cómo pagaste</span>
        <CampoSelect
          titulo={`Cómo pagaste ${linea.comercio}`}
          placeholder="Elegí cómo pagaste"
          opciones={OPCIONES_FORMA}
          valor={e.formaPago ?? ''}
          onCambio={(v) => {
            const f = formaPagoSchema.safeParse(v)
            if (f.success) onCambio({ formaPago: f.data })
          }}
        />
      </div>

      {e.formaPago && usaTarjeta(e.formaPago) && tarjetas.length > 0 && (
        <div className={cn('gap-space-xs flex min-w-0 flex-col', enFila && 'col-span-full lg:order-3')}>
          <span className={rotulo}>Tarjeta</span>
          <CampoSelect
            titulo={`Tarjeta de ${linea.comercio}`}
            placeholder="Elegí la tarjeta"
            opciones={tarjetas.map((t) => ({ valor: t.id, etiqueta: t.nombre }))}
            valor={e.tarjetaId ?? ''}
            onCambio={(v) => onCambio({ tarjetaId: v })}
          />
        </div>
      )}

      {(problema || resto > 0) && (
        <p
          id={`${idMonto}-nota`}
          className={cn(
            'text-body-sm tabular-nums',
            enFila && 'col-span-full lg:order-4',
            problema ? 'text-error' : 'text-on-surface-variant',
          )}
        >
          {problema ?? `Van a seguir quedando ${formatoARS(resto)}.`}
        </p>
      )}
    </div>
  )
}

function AvisoCuota() {
  return <span className="text-body-sm text-tertiary block">Ya tenés una cuota acá este mes</span>
}

/**
 * El encabezado y el ancho de la pantalla. `data-tarea` le avisa al layout que
 * esconda la bottom-nav y el FAB.
 */
export function MarcoCierre({
  mes,
  titulo,
  bajada,
  ancha = false,
  children,
}: {
  mes: string
  titulo: string
  bajada?: string
  /** Desde `lg`, la lista con los campos a la vista necesita más que `max-w-md`. */
  ancha?: boolean
  children: ReactNode
}) {
  return (
    <div
      data-tarea
      data-ancho={ancha ? 'completo' : undefined}
      className={cn('gap-space-lg mx-auto flex w-full flex-col', ancha && 'lg:max-w-[43rem]')}
    >
      <header className="flex flex-col items-start">
        <Link
          href={rutaPresupuesto(mes)}
          className="text-body-md text-on-surface-variant hover:text-on-surface active:text-primary -ml-1 flex min-h-11 items-center"
        >
          <Icono nombre="chevron_left" className="text-[20px]" />
          Presupuesto
        </Link>
        <h1 className="text-headline-lg-mobile text-on-surface">{titulo}</h1>
        {bajada && <p className="text-body-sm text-on-surface-variant mt-space-xs">{bajada}</p>}
      </header>
      {children}
    </div>
  )
}

/** Cuando no hay nada para cargar, o todavía no es momento. */
export function NadaParaCerrar({
  mes,
  icono,
  titulo,
  detalle,
}: {
  mes: string
  icono: string
  titulo: string
  detalle: string
}) {
  return (
    <Card className="items-center py-8 text-center">
      <span className="bg-secondary-container/40 text-on-secondary-container grid size-9 place-items-center rounded-full">
        <Icono nombre={icono} className="text-[20px]" />
      </span>
      <p className="text-headline-sm text-on-surface">{titulo}</p>
      <p className="text-body-sm text-on-surface-variant">{detalle}</p>
      <Link href={rutaPresupuesto(mes)} className={cn(botonSecundario, 'mt-space-sm flex min-h-11 items-center')}>
        Volver a Presupuesto
      </Link>
    </Card>
  )
}
