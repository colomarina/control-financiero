'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { eliminarOperacion, guardarOperacion, sugerirPrecio } from '@/app/actions/inversiones'
import { buscarActivos, type OpcionActivo } from '@/lib/core/activos'
import { formatoARS, parsearImporte } from '@/lib/core/dinero'
import { importeEnPesos } from '@/lib/core/inversiones'
import type { Operacion } from '@/lib/schemas/operacion'
import { CampoFecha } from '@/components/CampoFecha'
import { CampoSelect } from '@/components/CampoSelect'
import { Banner, Card, botonPrimario, botonSecundario, campo, etiqueta } from '@/components/ds'
import { cn } from '@/lib/utils'

export type TipoForm = 'inicial' | 'compra' | 'venta' | 'cobro'

const TABS: Array<{ tipo: TipoForm; texto: string }> = [
  { tipo: 'compra', texto: 'Compra' },
  { tipo: 'venta', texto: 'Venta' },
  { tipo: 'cobro', texto: 'Cobro' },
]
const GUARDAR: Record<TipoForm, string> = {
  inicial: 'Guardar saldo inicial',
  compra: 'Guardar compra',
  venta: 'Guardar venta',
  cobro: 'Guardar cobro',
}

const sinPeso = (centavos: number) => formatoARS(centavos).replace('$', '')

/**
 * Cargar o editar una operación. Uno solo para las dos cosas, como
 * `FormGasto`: con `operacion` edita, y ahí el tipo y el activo no cambian.
 */
export function FormOperacion({
  disponibles,
  enCartera,
  hoy,
  tipoInicial = 'compra',
  tickerInicial,
  operacion,
}: {
  /** Todo lo que se puede comprar. */
  disponibles: OpcionActivo[]
  /** Lo que se tiene o se tuvo: lo único que se puede vender o cobrar. */
  enCartera: OpcionActivo[]
  hoy: string
  tipoInicial?: TipoForm
  tickerInicial?: string
  operacion?: Operacion
}) {
  const router = useRouter()
  const [pendiente, startTransition] = useTransition()
  const [tipo, setTipo] = useState<TipoForm>(tipoInicial)
  const [activo, setActivo] = useState<OpcionActivo | null>(
    enCartera.find((o) => o.ticker === (operacion?.ticker ?? tickerInicial)) ?? null,
  )
  const [fecha, setFecha] = useState(operacion?.fecha ?? hoy)
  const [cantidad, setCantidad] = useState(operacion?.cantidad ? String(operacion.cantidad) : '')
  const [importe, setImporte] = useState(operacion ? importeInicial(operacion) : '')
  const [moneda, setMoneda] = useState<'ars' | 'usd'>(
    operacion ? (operacion.arsCentavos === null ? 'usd' : 'ars') : 'usd',
  )
  const [aproximado, setAproximado] = useState(operacion?.aproximado ?? false)
  const [buscando, setBuscando] = useState(false)
  const [sinPrecio, setSinPrecio] = useState(false)
  const pedido = useRef(0)

  const conPrecio = tipo === 'compra' || tipo === 'venta'
  const precio = parsearImporte(importe)
  const unidades = Number(cantidad.replace(/\./g, ''))
  const total =
    conPrecio && activo && precio && unidades > 0 ? importeEnPesos(unidades, precio, activo.clase) : null

  /** Completa el precio de ese día. Si cambian el activo o la fecha en el medio, gana lo último. */
  async function sugerir(a: OpcionActivo, f: string) {
    const nro = ++pedido.current
    setBuscando(true)
    setSinPrecio(false)
    const sugerido = await sugerirPrecio({ ticker: a.ticker, clase: a.clase, fecha: f }).catch(() => null)
    if (nro !== pedido.current) return
    setBuscando(false)
    setSinPrecio(sugerido === null)
    setImporte(sugerido === null ? '' : sinPeso(sugerido))
    setAproximado(sugerido !== null)
  }

  function cambiar(a: OpcionActivo | null, f: string, t: TipoForm) {
    setActivo(a)
    setFecha(f)
    if (a && (t === 'compra' || t === 'venta')) void sugerir(a, f)
  }

  function cambiarTipo(t: TipoForm) {
    if (t === tipo) return
    // Una respuesta de precio en camino no tiene que caer en el importe de un cobro.
    pedido.current += 1
    setBuscando(false)
    setSinPrecio(false)
    setTipo(t)
    setImporte('')
    setAproximado(false)
    const sirve = t === 'compra' || enCartera.some((o) => o.ticker === activo?.ticker)
    cambiar(sirve ? activo : null, fecha, t)
  }

  function enviar(formData: FormData) {
    startTransition(async () => {
      const r = await guardarOperacion(formData)
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(r.mensaje)
      router.replace('/inversiones')
    })
  }

  return (
    <form action={enviar} className="gap-space-md flex flex-col">
      {!operacion && (
        <div
          role="group"
          aria-label="Qué vas a cargar"
          className="bg-surface-container-low grid grid-cols-3 rounded-lg p-1"
        >
          {TABS.map((t) => (
            <button
              key={t.tipo}
              type="button"
              aria-pressed={tipo === t.tipo}
              onClick={() => cambiarTipo(t.tipo)}
              className={cn(
                'text-body-md focus-visible:ring-primary min-h-11 rounded-md outline-none focus-visible:ring-2',
                tipo === t.tipo
                  ? 'bg-surface-container-high text-on-surface font-medium'
                  : 'text-on-surface-variant',
              )}
            >
              {t.texto}
            </button>
          ))}
        </div>
      )}

      <Card className="gap-space-md">
        {operacion && <input type="hidden" name="id" value={operacion.id} />}
        <input type="hidden" name="tipo" value={tipo} />
        <input type="hidden" name="ticker" value={activo?.ticker ?? ''} />
        <input type="hidden" name="clase" value={activo?.clase ?? ''} />
        <input type="hidden" name="aproximado" value={conPrecio && aproximado ? 'si' : 'no'} />
        <input type="hidden" name="moneda" value={tipo === 'cobro' ? moneda : 'ars'} />

        <div className="gap-space-xs flex flex-col">
          <span className={etiqueta}>Activo</span>
          {operacion ? (
            <p className="text-body-lg text-on-surface">{activo && nombrar(activo)}</p>
          ) : tipo === 'compra' ? (
            <BuscadorActivo
              opciones={disponibles}
              elegido={activo}
              onElegir={(a) => cambiar(a, fecha, tipo)}
            />
          ) : (
            <CampoSelect
              titulo="Activo"
              placeholder="Elegí uno"
              opciones={enCartera.map((o) => ({ valor: o.ticker, etiqueta: nombrar(o) }))}
              valor={activo?.ticker ?? ''}
              onCambio={(v) => cambiar(enCartera.find((o) => o.ticker === v) ?? null, fecha, tipo)}
            />
          )}
        </div>

        <div className={cn('gap-space-sm grid', tipo !== 'cobro' && 'grid-cols-2')}>
          {tipo !== 'cobro' && (
            <div className="gap-space-xs flex flex-col">
              <label htmlFor="cantidad" className={etiqueta}>
                Cantidad
              </label>
              <input
                id="cantidad"
                name="cantidad"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value.replace(/[^\d.]/g, ''))}
                className={cn(campo, 'tabular-nums')}
              />
            </div>
          )}
          <div className="gap-space-xs flex flex-col">
            <span className={etiqueta}>Fecha</span>
            <CampoFecha name="fecha" defaultValue={fecha} onChange={(f) => cambiar(activo, f, tipo)} />
          </div>
        </div>

        <div className="gap-space-xs flex flex-col">
          <label htmlFor="importe" className={etiqueta}>
            {tipo === 'inicial'
              ? 'Lo que te costó, en dólares'
              : tipo === 'cobro'
                ? 'Cuánto te pagó'
                : activo?.clase === 'bono'
                  ? 'Precio cada 100, en pesos'
                  : 'Precio de cada uno, en pesos'}
          </label>
          <div className="gap-space-sm flex items-center">
            <input
              id="importe"
              name="importe"
              inputMode="decimal"
              autoComplete="off"
              placeholder={buscando ? 'Buscando el precio…' : '0'}
              value={importe}
              onChange={(e) => {
                // Lo que se tipea manda sobre una sugerencia que venga en camino.
                pedido.current += 1
                setBuscando(false)
                setImporte(e.target.value)
                setAproximado(false)
              }}
              className={cn(campo, 'tabular-nums')}
            />
            {tipo === 'cobro' && (
              <div className="w-32 shrink-0">
                <CampoSelect
                  titulo="Moneda"
                  valor={moneda}
                  onCambio={(v) => setMoneda(v as 'ars' | 'usd')}
                  opciones={[
                    { valor: 'usd', etiqueta: 'Dólares' },
                    { valor: 'ars', etiqueta: 'Pesos' },
                  ]}
                />
              </div>
            )}
          </div>
          {conPrecio && (aproximado || sinPrecio) && (
            <p role="status" className="text-body-sm text-on-surface-variant">
              {aproximado
                ? 'Aproximado: es el precio de ese día. Si te acordás del exacto, cambialo.'
                : 'No encontré el precio de ese día. Ponelo a mano.'}
            </p>
          )}
          {total !== null && (
            <p className="text-body-md text-on-surface-variant">
              Total: <span className="text-label-numeric text-on-surface tabular-nums">{formatoARS(total)}</span>
            </p>
          )}
        </div>

        {tipo === 'inicial' && operacion && (
          <div className="gap-space-xs flex flex-col">
            <label htmlFor="cobrado" className={etiqueta}>
              Lo que ya te había pagado, en dólares
            </label>
            <input
              id="cobrado"
              name="cobrado"
              inputMode="decimal"
              autoComplete="off"
              defaultValue={sinPeso(operacion.cobradoUsdCentavos)}
              className={cn(campo, 'tabular-nums')}
            />
          </div>
        )}

        <button
          type="submit"
          disabled={pendiente || !activo || !precio || (tipo !== 'cobro' && !(unidades > 0))}
          className={botonPrimario}
        >
          {pendiente ? 'Guardando…' : GUARDAR[tipo]}
        </button>
      </Card>

      {conPrecio && !operacion && (
        <Banner>
          Esto no carga un gasto. Si la plata salió de tu bolsillo, cargala también en Cargar gasto.
        </Banner>
      )}
      {operacion && <BotonBorrar id={operacion.id} />}
    </form>
  )
}

const nombrar = (o: OpcionActivo) => (o.nombre === o.ticker ? o.ticker : `${o.ticker}, ${o.nombre}`)

function importeInicial(o: Operacion): string {
  if (o.arsCentavos === null) return sinPeso(o.usdCentavos)
  if (o.tipo === 'cobro' || o.cantidad === 0) return sinPeso(o.arsCentavos)
  const cada = o.clase === 'bono' ? 100 : 1
  return sinPeso(Math.round((o.arsCentavos * cada) / o.cantidad))
}

/** Más de mil activos no entran en un desplegable: se busca por ticker o por nombre. */
function BuscadorActivo({
  opciones,
  elegido,
  onElegir,
}: {
  opciones: OpcionActivo[]
  elegido: OpcionActivo | null
  onElegir: (o: OpcionActivo | null) => void
}) {
  const [texto, setTexto] = useState(elegido ? nombrar(elegido) : '')
  const resultados = elegido ? [] : buscarActivos(opciones, texto)

  return (
    <div className="gap-space-xs flex flex-col">
      <input
        aria-label="Buscar activo"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="Buscá por nombre o sigla"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value)
          if (elegido) onElegir(null)
        }}
        className={campo}
      />
      {resultados.length > 0 && (
        <ul aria-label="Resultados" className="bg-surface-container-high rounded-lg p-1">
          {resultados.map((o) => (
            <li key={`${o.clase}-${o.ticker}`}>
              <button
                type="button"
                onClick={() => {
                  setTexto(nombrar(o))
                  onElegir(o)
                }}
                className="gap-space-sm px-space-sm text-body-md hover:bg-surface-container-highest focus-visible:bg-surface-container-highest active:bg-surface-container-highest flex min-h-11 w-full items-center rounded-lg text-left outline-none"
              >
                <span className="text-on-surface w-16 shrink-0 font-medium">{o.ticker}</span>
                <span className="text-on-surface-variant truncate">{o.nombre !== o.ticker && o.nombre}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!elegido && texto.trim().length > 1 && resultados.length === 0 && (
        <p role="status" className="text-body-sm text-on-surface-variant">
          No encontré ese activo.
        </p>
      )}
    </div>
  )
}

/** Dos toques para borrar, como en un gasto: el segundo dentro de los 4 segundos. */
export function BotonBorrar({ id }: { id: string }) {
  const router = useRouter()
  const [confirmando, setConfirmando] = useState(false)
  const [pendiente, startTransition] = useTransition()

  useEffect(() => {
    if (!confirmando) return
    const t = setTimeout(() => setConfirmando(false), 4000)
    return () => clearTimeout(t)
  }, [confirmando])

  function borrar() {
    if (!confirmando) {
      setConfirmando(true)
      return
    }
    startTransition(async () => {
      const r = await eliminarOperacion(id)
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(r.mensaje)
      router.replace('/inversiones')
    })
  }

  return (
    <button
      type="button"
      disabled={pendiente}
      onClick={borrar}
      className={cn(botonSecundario, 'text-error min-h-11')}
    >
      {pendiente ? 'Borrando…' : confirmando ? 'Tocá de nuevo para borrar' : 'Borrar operación'}
    </button>
  )
}
