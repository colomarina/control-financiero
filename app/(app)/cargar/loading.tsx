import { Cargando, Esqueleto } from '@/components/ds'
import { EsqueletoFormGasto } from '@/components/EsqueletoFormGasto'

/** Fallback de Cargar: volver, título y la silueta del formulario. */
export default function CargandoCargar() {
  return (
    <Cargando>
      <div className="flex flex-col">
        <div className="flex h-11 items-center">
          <Esqueleto className="h-5 w-16" />
        </div>
        <Esqueleto className="h-8 w-44" />
      </div>
      <EsqueletoFormGasto />
    </Cargando>
  )
}
