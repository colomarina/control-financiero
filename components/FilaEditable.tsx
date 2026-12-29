'use client'

import { useState, useTransition, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Icono } from '@/components/Icono'
import { botonSecundario } from '@/components/ds'
import { cn } from '@/lib/utils'

/**
 * Lo que devuelve una action de fila. Las tres (`guardarLineaDirecto`,
 * `guardarFijoDirecto`, `actualizarComercio`) tienen esta forma, así que
 * encajan por estructura sin importar sus tipos propios.
 */
export type ResultadoFila =
  | { ok: true; mensaje: string }
  | { ok: false; error: string }
  | null

/**
 * Una fila de lista que se abre para editarse.
 *
 * Son tres pantallas con la misma pieza —el plan de `/presupuesto`, el
 * checklist de `/fijos`, el catálogo de `/config`— y antes cada una la
 * resolvía por su cuenta: una abría con un "Editar plan" subrayado, otra con
 * un lápiz, la tercera sin ninguna pista. Peor: al guardar, la página se
 * revalidaba por detrás pero el editor quedaba abierto mostrando lo mismo que
 * antes, así que **guardar no se veía**.
 *
 * Acá vive esa fila una sola vez:
 *
 * - **Abrir**: toda la fila es el `<summary>`, con el lápiz en círculo a la
 *   derecha que se tiñe al abrirse. Es la única pista de que hay algo adentro.
 * - **Guardar**: la action devuelve `{ ok, mensaje }`, sale un toast y la fila
 *   **se cierra**. El cierre es la mitad del aviso: la fila vuelve a su estado
 *   de lectura y ahí se ve el número nuevo.
 * - **Si falla**: toast rojo y la fila queda abierta con lo tipeado, que es lo
 *   único que permite corregirlo.
 * - **Quitar** (opcional): un segundo botón del mismo formulario, a la derecha
 *   de Guardar, con su propia action. Manda los mismos campos, avisa con el
 *   mismo toast y cierra la fila igual. Antes el plan se quitaba "guardando
 *   en 0" (nadie lo descubría) y los fijos con un link suelto debajo que no
 *   avisaba nada.
 *
 * Es client component por el `open` controlado y el `useTransition`; los hijos
 * los sigue renderizando el server, igual que en `Seccion`.
 */
export function FilaEditable({
  resumen,
  accion,
  children,
  pie,
  quitar,
  textoBoton = 'Guardar',
}: {
  /** Lo que se ve con la fila cerrada. Va entero adentro del `<summary>`. */
  resumen: ReactNode
  accion: (formData: FormData) => Promise<ResultadoFila>
  /** Los campos del formulario. */
  children: ReactNode
  /**
   * Contenido **fuera** del `<form>`: una aclaración, o un segundo formulario
   * como el "Quitar de fijos", que anidado no podría existir.
   */
  pie?: ReactNode
  /** Botón destructivo dentro del mismo formulario ("Quitar del plan"). */
  quitar?: { accion: (formData: FormData) => Promise<ResultadoFila>; texto: string }
  textoBoton?: string
}) {
  const [abierta, setAbierta] = useState(false)
  const [pendiente, startTransition] = useTransition()

  const enviar = (fn: typeof accion) => (formData: FormData) => {
    startTransition(async () => {
      const r = await fn(formData)
      if (!r) return
      if (r.ok) {
        toast.success(r.mensaje)
        setAbierta(false)
      } else {
        toast.error(r.error)
      }
    })
  }

  return (
    <details
      open={abierta}
      onToggle={(e) => setAbierta(e.currentTarget.open)}
      // Con nombre: esta fila vive adentro de una `Seccion`, que también es un
      // `group`, y un `group-open` a secas se prendía con la sección abierta.
      className="group/fila"
    >
      <summary className="hover:bg-surface-container-high cursor-pointer list-none rounded-lg transition-colors select-none">
        {/* El padding lo trae cada `resumen` (una `ItemLista`, o el bloque
            que arme la pantalla): así la fila cerrada se ve igual que antes de
            tener editor. Acá solo queda el aire que necesita el lápiz. */}
        <div className="pr-space-sm gap-space-sm flex items-center">
          <div className="min-w-0 flex-1">{resumen}</div>
          <span
            className={cn(
              'grid size-8 shrink-0 place-items-center rounded-full transition-colors',
              'bg-surface-container-highest text-on-surface-variant',
              'group-open/fila:bg-primary/10 group-open/fila:text-primary',
            )}
          >
            <Icono
              nombre="edit"
              className="text-[18px] transition-transform group-open/fila:rotate-12"
            />
          </span>
          <span className="sr-only">Editar</span>
        </div>
      </summary>

      <div className="px-space-sm pb-space-sm gap-space-sm mt-space-sm border-outline-variant flex flex-col border-t pt-3">
        <form action={enviar(accion)} className="gap-space-sm flex flex-col">
          {children}
          <div className="gap-space-sm flex items-center justify-between">
            <button
              type="submit"
              disabled={pendiente}
              className={cn(botonSecundario, 'disabled:opacity-40')}
            >
              {pendiente ? 'Guardando…' : textoBoton}
            </button>
            {quitar && (
              <button
                type="submit"
                formAction={enviar(quitar.accion)}
                disabled={pendiente}
                className="gap-space-xs text-body-sm text-error px-space-sm flex min-h-11 items-center rounded-lg active:bg-error/10 disabled:opacity-40"
              >
                <Icono nombre="delete" className="text-[18px]" />
                {quitar.texto}
              </button>
            )}
          </div>
        </form>

        {pie}
      </div>
    </details>
  )
}
