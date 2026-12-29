'use client'

import { useEffect, useId, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  guardarMovimiento,
  editarMovimiento,
  eliminarMovimiento,
} from '@/app/actions/movimientos'
import {
  guardarCompraEnCuotas,
  editarCompraEnCuotas,
  eliminarCompraEnCuotas,
} from '@/app/actions/cuotas'
import {
  FORMAS_PAGO,
  ETIQUETA_FORMA_PAGO,
  formaPagoSchema,
  type FormaPago,
  type MovimientoDetalle,
} from '@/lib/schemas/movimiento'
import type { CompraCuotasDetalle } from '@/lib/schemas/compraCuotas'
import type { Comercio } from '@/lib/schemas/comercio'
import { Card, TituloCard, Banner, campo, botonPrimario } from '@/components/ds'
import { BarraAccion } from '@/components/BarraAccion'
import { Icono } from '@/components/Icono'
import { CampoImporte, type CampoImporteHandle } from '@/components/CampoImporte'
import { CampoSelect } from '@/components/CampoSelect'
import { usaTarjeta } from '@/lib/core/tarjetas'
import type { Tarjeta } from '@/lib/schemas/tarjeta'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CampoFecha } from '@/components/CampoFecha'
import {
  IMPORTE_VACIO,
  desdeCentavos,
  mostrar,
  estaVacio,
  type Importe,
} from '@/lib/core/keypad'
import { parsearImporte, formatoARS } from '@/lib/core/dinero'
import { nombreMes } from '@/lib/core/fechas'
import { resumenPlan } from '@/lib/core/cuotas'
import { TOPE_DE_FORMA_PAGO } from '@/lib/core/gastos'
import { formaPreseleccionada } from '@/lib/core/frecuentes'
import type { Tope } from '@/lib/core/puntuales'
import { cn } from '@/lib/utils'

/**
 * El formulario de un gasto, que sirve para cargarlo y para editarlo.
 *
 * Pensado para usarse parado en la caja del super: importe primero y grande,
 * comercio a un tap, forma de pago en chips (las dos de siempre) o en el select.
 *
 * Es uno solo a propósito. Si la edición tuviera su propio formulario, las dos
 * pantallas se irían separando —un campo nuevo acá, una validación distinta
 * allá— hasta que un gasto editado dejara de cumplir las reglas de uno nuevo.
 */
export function FormGasto({
  comercios,
  frecuentes,
  hoy,
  movimiento,
  compra,
  minimoCuotas = 1,
  umbrales = { tarjeta: null, efectivo: null },
  formasFrecuentes = ['tarjeta_credito', 'tarjeta_debito'],
  ultimaForma = {},
  tarjetas = [],
  ultimaTarjeta = {},
  tarjetaDefecto = null,
}: {
  comercios: Comercio[]
  /** Atajos: los comercios más usados en los últimos dos meses. */
  frecuentes: Comercio[]
  hoy: string
  /** Si viene, el formulario edita ese movimiento en vez de crear uno nuevo. */
  movimiento?: MovimientoDetalle
  /** Si viene, el formulario edita esa compra en cuotas en vez de un movimiento suelto. */
  compra?: CompraCuotasDetalle
  /**
   * Piso del stepper de Cuotas al editar una compra: las que ya transcurrieron
   * no se pueden bajar. Viene calculado del server —`cuotasTranscurridas`
   * necesita "hoy", y este componente es cliente— y no se usa fuera de ese modo.
   */
  minimoCuotas?: number
  /**
   * Desde qué importe (centavos) una compra se sugiere como puntual, por tope.
   * `null` si no hay histórico. Sin usar al editar una compra en cuotas.
   */
  umbrales?: Record<Tope, number | null>
  /** Las dos formas de pago más usadas: van como botones; el resto, en el select. */
  formasFrecuentes?: FormaPago[]
  /** Con qué se pagó cada comercio la última vez (id -> forma), para preseleccionar en un alta. */
  ultimaForma?: Record<string, FormaPago>
  /** Las tarjetas que se ofrecen: las activas, más la del gasto que se edita aunque esté de baja. */
  tarjetas?: Tarjeta[]
  /** Con qué tarjeta se pagó cada comercio la última vez (id -> tarjetaId). */
  ultimaTarjeta?: Record<string, string>
  /** La tarjeta de un alta cuando el comercio no tiene historia: la más usada. */
  tarjetaDefecto?: string | null
}) {
  // Tres modos: alta (ninguno de los dos), editar un movimiento suelto, o
  // editar una compra en cuotas. `base` junta los campos que movimiento y
  // compra comparten (fecha, comercio, forma de pago...) para no repetir el
  // ternario en cada inicialización.
  const esCompra = compra !== undefined
  const esEdicion = movimiento !== undefined || esCompra
  const base = movimiento ?? compra
  const router = useRouter()

  const [enTransicion, startTransition] = useTransition()
  /**
   * Se enciende al terminar de guardar o borrar una edición y **no se apaga**:
   * el componente se desmonta cuando llega la pantalla destino.
   *
   * Sin esto, entre que la action responde y la navegación ocurre, el botón
   * volvía por un instante a decir "Guardar cambios" —como si no hubiera
   * pasado nada— y recién después saltaba. Ese parpadeo es lo que se sentía
   * raro.
   */
  const [saliendo, setSaliendo] = useState(false)
  /** Para que el botón de borrar no diga "Guardando…", que sería mentira. */
  const [borrando, setBorrando] = useState(false)
  /**
   * Borrar pide dos toques en vez del `confirm()` del sistema, que lo dibuja el
   * SO y no se puede vestir. El primero arma la confirmación; si no llega el
   * segundo en 4 s, se desarma sola.
   */
  const [confirmando, setConfirmando] = useState(false)
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendiente = enTransicion || saliendo
  const [importe, setImporte] = useState<Importe>(
    movimiento
      ? desdeCentavos(movimiento.importeCentavos)
      : compra
        ? desdeCentavos(compra.importeCuotaCentavos)
        : IMPORTE_VACIO,
  )
  // `form.reset()` no alcanza para un campo controlado: sin esto, después de
  // cargar un gasto de ayer el siguiente arrancaría también en ayer. Cambiar
  // la key remonta el campo y vuelve a hoy.
  const [versionFecha, setVersionFecha] = useState(0)
  const [formaPago, setFormaPago] = useState<FormaPago>(
    base?.formaPago ?? formasFrecuentes[0] ?? 'tarjeta_credito',
  )
  const [comercioId, setComercioId] = useState(base?.comercioId ?? '')
  const [busqueda, setBusqueda] = useState(base?.comercio ?? '')
  // En alta arranca en 1 (un gasto de siempre); al editar una compra, en el
  // número de cuotas que tiene hoy. `CampoFecha` guarda la fecha en un input
  // oculto; este estado es la única copia que el resumen necesita leer.
  const [cuotas, setCuotas] = useState(compra?.cuotas ?? 1)
  const [fecha, setFecha] = useState(base?.fecha ?? hoy)
  // `null` = sin decisión manual: manda la sugerencia por monto. Siempre viaja
  // en el form (también al editar), o cada edición borraría una marca manual.
  const [forzado, setForzado] = useState<boolean | null>(movimiento?.puntual ?? null)
  // Una forma elegida a mano no la pisa la preselección por comercio.
  const [formaTocada, setFormaTocada] = useState(false)
  // Mismo criterio para la tarjeta: viaja siempre en el form, pero la action
  // la descarta si la forma de pago no pasa por una (efectivo, transferencia).
  const [tarjetaId, setTarjetaId] = useState(base?.tarjetaId ?? tarjetaDefecto ?? '')
  const [tarjetaTocada, setTarjetaTocada] = useState(false)
  const listaId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const importeRef = useRef<CampoImporteHandle>(null)

  /**
   * El reset va acá y no en un efecto: limpiar el formulario es consecuencia
   * directa del envío, no de que el estado haya cambiado.
   */
  function enviar(formData: FormData) {
    startTransition(async () => {
      const r = esCompra
        ? await editarCompraEnCuotas(null, formData)
        : movimiento
          ? await editarMovimiento(null, formData)
          : cuotas >= 2
            ? await guardarCompraEnCuotas(null, formData)
            : await guardarMovimiento(null, formData)

      if (!r) return

      if (!r.ok) {
        toast.error(r.error)
        return
      }

      toast.success(r.mensaje)

      if (esEdicion) {
        // Editar es una visita puntual: terminada, se vuelve de donde se vino.
        // El botón queda en "Guardando…" hasta que la pantalla destino aparece.
        setSaliendo(true)
        router.back()
        return
      }

      formRef.current?.reset()
      setImporte(IMPORTE_VACIO)
      setComercioId('')
      setBusqueda('')
      setVersionFecha((v) => v + 1)
      setFecha(hoy)
      setCuotas(1)
      setForzado(null)
      setFormaPago(formasFrecuentes[0] ?? 'tarjeta_credito')
      setFormaTocada(false)
      setTarjetaId(tarjetaDefecto ?? '')
      setTarjetaTocada(false)
      // Listo para el próximo gasto sin tener que tocar el monto.
      importeRef.current?.enfocar()
    })
  }

  function limpiarTemporizador() {
    if (temporizador.current) clearTimeout(temporizador.current)
    temporizador.current = null
  }

  // Si el componente se desmonta con la ventana abierta, no queda un
  // setState colgado.
  useEffect(() => limpiarTemporizador, [])

  const mensajeBorrar = compra
    ? `Se borra la compra en ${compra.comercio} y desaparecen también las cuotas que ya pasaron. No se puede deshacer.`
    : base
      ? `Se borra el gasto de ${base.comercio}. No se puede deshacer.`
      : ''

  function borrar() {
    if (!base) return
    if (!confirmando) {
      setConfirmando(true)
      limpiarTemporizador()
      temporizador.current = setTimeout(() => setConfirmando(false), 4000)
      return
    }
    limpiarTemporizador()
    setConfirmando(false)

    setBorrando(true)
    startTransition(async () => {
      const r = compra ? await eliminarCompraEnCuotas(compra.id) : await eliminarMovimiento(base.id)
      if (r?.ok) {
        toast.success(r.mensaje)
        setSaliendo(true)
        router.back()
      } else if (r) {
        // Si falló seguís en la pantalla: el botón tiene que volver a estar
        // usable para reintentar.
        setBorrando(false)
        toast.error(r.error)
      }
    })
  }

  // El datalist devuelve el NOMBRE; acá lo traducimos al id que espera la action.
  function alElegirComercio(valor: string) {
    setBusqueda(valor)
    const hit = comercios.find((c) => c.nombre.toLowerCase() === valor.trim().toLowerCase())
    setComercioId(hit?.id ?? '')
    if (hit) preseleccionarForma(hit.id)
  }

  /**
   * En un alta, elegir el comercio trae la forma con que se lo pagó la última
   * vez: Netflix cae en débito automático, la verdulería en efectivo. Al editar
   * no se toca, porque la forma ya es un dato cargado.
   */
  function preseleccionarForma(id: string) {
    const forma = formaPreseleccionada(ultimaForma, id, {
      editando: base !== undefined,
      tocada: formaTocada,
    })
    if (forma) setFormaPago(forma)

    // La tarjeta sigue la misma regla: solo en un alta y si no se eligió a mano.
    if (base === undefined && !tarjetaTocada) {
      setTarjetaId(ultimaTarjeta[id] ?? tarjetaDefecto ?? '')
    }
  }

  function elegirForma(f: FormaPago) {
    setFormaPago(f)
    setFormaTocada(true)
  }

  /**
   * Tap en un atajo. Llena también el input de texto: así el campo queda
   * coherente con lo elegido y se puede corregir desde ahí sin pelear con el
   * chip seleccionado.
   */
  function elegirComercio(c: Comercio) {
    setComercioId(c.id)
    setBusqueda(c.nombre)
    preseleccionarForma(c.id)
  }

  const elegido = comercios.find((c) => c.id === comercioId)

  const umbral = umbrales[TOPE_DE_FORMA_PAGO[formaPago]]
  const importeCentavos = parsearImporte(mostrar(importe)) ?? 0
  const sugerido = !elegido?.esFijo && umbral !== null && importeCentavos > umbral
  const puntualActivo = forzado ?? sugerido
  const plan = !movimiento && cuotas >= 2 ? resumenPlan(importeCentavos, cuotas, fecha) : null
  // El botón está siempre a la vista: apagado, dice qué falta para prenderse.
  const falta = estaVacio(importe) ? 'Falta el importe' : comercioId === '' ? 'Falta el comercio' : null

  return (
    // `data-tarea`: el layout esconde la bottom-nav y el FAB, y `BarraAccion`
    // ocupa ese lugar con el botón de guardar.
    <form ref={formRef} action={enviar} data-tarea className="gap-space-md flex flex-col">
      {base && <input type="hidden" name="id" value={base.id} />}
      <input type="hidden" name="comercioId" value={comercioId} />
      <input type="hidden" name="formaPago" value={formaPago} />
      <input type="hidden" name="tarjetaId" value={tarjetaId} />

      {/* El importe es el protagonista. El valor viaja como texto ('1.500,50')
          porque la action lo parsea con `parsearImporte`. Con 2+ cuotas es el
          importe de CADA cuota, no el total: `guardarCompraEnCuotas` lo toma así. */}
      <input type="hidden" name="importe" value={mostrar(importe)} />
      {/* No va al editar un movimiento suelto: ese modo ni siquiera muestra el
          campo. Sí va en alta (venga o no a ser una compra) y al editar una
          compra, que siempre manda `cuotas`. */}
      {!movimiento && <input type="hidden" name="cuotas" value={cuotas} />}
      {!esCompra && (
        <input
          type="hidden"
          name="puntual"
          value={forzado === null ? '' : forzado ? 'si' : 'no'}
        />
      )}

      <Card>
        <TituloCard>Importe</TituloCard>
        <CampoImporte
          ref={importeRef}
          valor={importe}
          onChange={setImporte}
          autoFocus={!esEdicion}
        />
      </Card>

      <Card>
        <TituloCard>Comercio</TituloCard>

        {/* Los dos habituales, a un tap. Uno distinto se busca abajo. */}
        {frecuentes.length > 0 && (
          <div className="gap-space-sm grid grid-cols-2">
            {frecuentes.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => elegirComercio(c)}
                aria-pressed={comercioId === c.id}
                className={cn(
                  'px-space-sm gap-space-xs flex touch-manipulation flex-col items-start',
                  'rounded-lg py-2 text-left transition-transform active:scale-95',
                  comercioId === c.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-high text-on-surface',
                )}
              >
                <span className="text-body-md w-full truncate">{c.nombre}</span>
                <span
                  className={cn(
                    'text-body-sm w-full truncate',
                    comercioId === c.id ? 'text-on-primary/70' : 'text-on-surface-variant',
                  )}
                >
                  {c.categoria}
                </span>
              </button>
            ))}
          </div>
        )}

        <input
          id="comercio"
          aria-label="Comercio"
          list={listaId}
          value={busqueda}
          onChange={(e) => alElegirComercio(e.target.value)}
          placeholder={frecuentes.length > 0 ? 'Otro comercio…' : 'Empezá a escribir…'}
          autoComplete="off"
          required
          className={campo}
        />
        <datalist id={listaId}>
          {comercios.map((c) => (
            <option key={c.id} value={c.nombre}>
              {c.categoria}
            </option>
          ))}
        </datalist>

        {elegido ? (
          <p className="text-body-sm text-on-surface-variant">
            {elegido.categoria}
            {elegido.subcategoria ? ` · ${elegido.subcategoria}` : ''}
            {elegido.esFijo ? ' · gasto fijo' : ''}
          </p>
        ) : busqueda.trim() !== '' ? (
          <p className="text-body-sm text-tertiary">
            Ese comercio no está en el catálogo. Elegí uno de la lista.
          </p>
        ) : (
          <Banner icono="auto_awesome">
            La categoría y si es fijo salen solos del comercio.
          </Banner>
        )}
      </Card>

      <Card>
        <fieldset className="gap-space-sm flex flex-col">
          <legend className="text-label-caps text-on-surface-variant mb-space-sm uppercase">
            Forma de pago
          </legend>
          <div className="gap-space-sm grid grid-cols-2">
            {formasFrecuentes.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => elegirForma(f)}
                aria-pressed={formaPago === f}
                className={cn(
                  'px-space-sm text-body-md rounded-lg py-3 transition-transform active:scale-95',
                  formaPago === f
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-high text-on-surface',
                )}
              >
                {ETIQUETA_FORMA_PAGO[f]}
              </button>
            ))}
          </div>
          {/* Las otras tres, a un toque más. Si la elegida no es un botón, el
              select la muestra; si lo es, queda en "Otra…". */}
          <CampoSelect
            titulo="Otra forma de pago"
            placeholder="Otra…"
            opciones={FORMAS_PAGO.filter((f) => !formasFrecuentes.includes(f)).map((f) => ({
              valor: f,
              etiqueta: ETIQUETA_FORMA_PAGO[f],
            }))}
            valor={formasFrecuentes.includes(formaPago) ? '' : formaPago}
            onCambio={(v) => {
              const forma = formaPagoSchema.safeParse(v)
              if (forma.success) elegirForma(forma.data)
            }}
          />
          {/* Con qué tarjeta: decide si el gasto suma a la meta del banco.
              Solo para las formas que pasan por el resumen. */}
          {usaTarjeta(formaPago) && tarjetas.length > 0 && (
            <CampoSelect
              variante="filtro"
              icono="credit_card"
              titulo="Tarjeta"
              placeholder="Elegí una"
              opciones={tarjetas.map((t) => ({ valor: t.id, etiqueta: t.nombre }))}
              valor={tarjetaId}
              onCambio={(v) => {
                setTarjetaId(v)
                setTarjetaTocada(true)
              }}
            />
          )}
          {/* Al editar un movimiento suelto no tiene sentido: convertir un gasto
              ya cargado en una compra en cuotas (o viceversa) es otra operación,
              no una edición, y dejar el stepper visible ahí sería un control a la
              vista que no hace nada. Al editar una compra sí se muestra —achicar
              el plan es la forma de registrar una baja o una devolución— con el
              piso en `minimoCuotas`: las cuotas ya transcurridas no se pueden
              borrar, quedan pagadas.

              Es un renglón y no una card propia: casi siempre es 1. Y se ve con
              cualquier forma de pago, porque el valor viaja siempre: escondido,
              un 3 olvidado se guardaría sin que nadie lo vea. */}
          {!movimiento && (
            <div className="flex items-center justify-between">
              <span id="cuotas-titulo" className="text-body-md text-on-surface">
                Cuotas
              </span>
              <div
                role="group"
                aria-labelledby="cuotas-titulo"
                className="gap-space-sm flex items-center"
              >
                <button
                  type="button"
                  onClick={() => setCuotas((c) => Math.max(minimoCuotas, c - 1))}
                  disabled={cuotas === minimoCuotas}
                  aria-label="Menos cuotas"
                  className="bg-surface-container-high text-on-surface flex h-11 w-11 items-center justify-center rounded-lg transition-transform active:scale-95 disabled:opacity-40"
                >
                  <Icono nombre="remove" className="text-[20px]" />
                </button>
                <span
                  aria-live="polite"
                  className="text-headline-sm text-on-surface w-8 text-center tabular-nums"
                >
                  {cuotas}
                </span>
                <button
                  type="button"
                  onClick={() => setCuotas((c) => Math.min(48, c + 1))}
                  disabled={cuotas === 48}
                  aria-label="Más cuotas"
                  className="bg-surface-container-high text-on-surface flex h-11 w-11 items-center justify-center rounded-lg transition-transform active:scale-95 disabled:opacity-40"
                >
                  <Icono nombre="add" className="text-[20px]" />
                </button>
              </div>
            </div>
          )}

          {plan && (
            <Banner icono="credit_card">
              <span className="text-on-surface">
                {cuotas} cuotas de {formatoARS(importeCentavos)} ={' '}
                <span className="text-primary">{formatoARS(plan.total)}</span>. De{' '}
                {nombreMes(plan.desde)} a {nombreMes(plan.hasta)}.
              </span>
            </Banner>
          )}
        </fieldset>
      </Card>

      {!esCompra && cuotas < 2 && (
        <Card>
          <div className="gap-space-md flex items-center justify-between">
            <div className="gap-space-xs flex flex-col">
              <div className="gap-space-xs flex items-center">
                <span id="puntual-titulo" className="text-body-md text-on-surface">
                  Compra puntual
                </span>
                {/* Un popover y no un tooltip: en el celular no hay hover. */}
                <Popover>
                  <PopoverTrigger
                    type="button"
                    aria-label="Qué es una compra puntual"
                    className="text-on-surface-variant focus-visible:ring-primary -m-2.5 flex h-11 w-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 active:scale-95"
                  >
                    <Icono nombre="info" className="text-[18px]" />
                  </PopoverTrigger>
                  <PopoverContent align="start" className="text-body-sm text-on-surface w-72">
                    <p>
                      Una compra grande que no se repite: una tele, un pasaje, un
                      regalo. Suma al gasto del mes, pero no entra en tu ritmo
                      diario, así el cierre estimado no la multiplica por los días
                      que quedan.
                    </p>
                    <p className="text-on-surface-variant mt-space-sm">
                      Se prende sola si el monto supera unos 5 días de tu gasto
                      normal. Si no corresponde, apagala.
                    </p>
                  </PopoverContent>
                </Popover>
              </div>
              <span className="text-body-sm text-on-surface-variant">
                {forzado === null && sugerido
                  ? 'Lo marcamos por el monto'
                  : 'No se proyecta al resto del mes'}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={puntualActivo}
              aria-labelledby="puntual-titulo"
              onClick={() => setForzado(!puntualActivo)}
              className={cn(
                'relative h-7 w-12 shrink-0 rounded-full transition-colors',
                'focus-visible:ring-primary outline-none focus-visible:ring-2',
                puntualActivo ? 'bg-primary' : 'bg-surface-container-high',
              )}
            >
              <span
                className={cn(
                  'absolute top-1 left-1 h-5 w-5 rounded-full transition-transform',
                  puntualActivo ? 'bg-on-primary translate-x-5' : 'bg-on-surface-variant',
                )}
              />
            </button>
          </div>
        </Card>
      )}

      <Card>
        <div className="gap-space-sm grid grid-cols-2">
          <div className="gap-space-xs flex flex-col">
            <TituloCard>Fecha</TituloCard>
            <CampoFecha
              key={versionFecha}
              name="fecha"
              defaultValue={base?.fecha ?? hoy}
              onChange={setFecha}
            />
          </div>
          <div className="gap-space-xs flex flex-col">
            <TituloCard>Banco</TituloCard>
            <input
              name="banco"
              aria-label="Banco"
              placeholder="Opcional"
              autoComplete="off"
              defaultValue={base?.banco ?? ''}
              className={campo}
            />
          </div>
        </div>

        <div className="gap-space-xs mt-space-sm flex flex-col">
          <TituloCard>Nota</TituloCard>
          <input
            name="nota"
            aria-label="Nota"
            placeholder="Opcional"
            autoComplete="off"
            defaultValue={base?.nota ?? ''}
            className={campo}
          />
        </div>
      </Card>

      <BarraAccion pegada>
        <button
          type="submit"
          disabled={pendiente || falta !== null}
          className={cn(
            botonPrimario,
            falta && 'bg-surface-container-high text-on-surface-variant disabled:opacity-100',
          )}
        >
          {!falta && (
            <Icono nombre={pendiente ? 'hourglass_top' : 'check'} className="text-[20px]" />
          )}
          {pendiente ? 'Guardando…' : (falta ?? (esEdicion ? 'Guardar cambios' : 'Guardar'))}
        </button>
      </BarraAccion>

      {esEdicion && (
        // Borrar va último y en rojo sobre fondo plano: es destructivo, no
        // tiene que competir visualmente con guardar.
        <button
          type="button"
          onClick={borrar}
          disabled={pendiente}
          className={cn(
            'text-body-md gap-space-sm flex h-12 w-full items-center justify-center rounded-lg transition-transform active:scale-95 disabled:opacity-40',
            confirmando ? 'bg-error text-on-error' : 'text-error',
          )}
        >
          <Icono nombre={borrando ? 'hourglass_top' : 'delete'} className="text-[20px]" />
          {/* "Borrar gasto" alcanza para un movimiento: desaparece y listo. Una
              compra necesita la aclaración, porque bajar las cuotas (arriba)
              también borra algo —las que faltaban— y es la operación correcta
              para una baja o devolución. Esto es para "lo cargué mal". */}
          {borrando
            ? 'Borrando…'
            : confirmando
              ? 'Tocá de nuevo para borrar'
              : esCompra
                ? 'Borrar — lo cargué mal'
                : 'Borrar gasto'}
        </button>
      )}
      {esEdicion && confirmando && (
        <p role="status" className="text-on-surface-variant text-body-sm text-center">
          {mensajeBorrar}
        </p>
      )}
    </form>
  )
}
