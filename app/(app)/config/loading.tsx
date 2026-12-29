import { Cargando, Card, Esqueleto } from '@/components/ds'

/**
 * Fallback de Configuración: los ajustes plegados y el catálogo abierto, que en
 * desktop va a la derecha.
 */
export default function CargandoConfig() {
  return (
    <Cargando>
      <div
        data-ancho="completo"
        className="gap-space-md mx-auto flex w-full flex-col lg:max-w-[70rem]"
      >
        <Esqueleto className="h-9 w-52" />
        <div className="gap-space-md grid grid-cols-1 items-start lg:grid-cols-2">
          <div className="gap-space-md flex flex-col">
            {[0, 1, 2, 3].map((i) => (
              <Esqueleto key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
          <Card className="gap-space-md">
            <Esqueleto className="h-6 w-28" />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <Esqueleto key={i} className="h-12 w-full" />
            ))}
          </Card>
        </div>
      </div>
    </Cargando>
  )
}
