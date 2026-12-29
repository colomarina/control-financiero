import { Cargando, Card, Esqueleto } from '@/components/ds'

/**
 * Fallback de Presupuesto: selector de mes, totales y las líneas del plan. En
 * desktop, los totales a la izquierda y las líneas a la derecha.
 */
export default function CargandoPresupuesto() {
  return (
    <Cargando>
      <div
        data-ancho="completo"
        className="gap-space-lg mx-auto flex w-full flex-col lg:max-w-[70rem]"
      >
        <div className="gap-space-sm flex flex-col lg:flex-row lg:items-center lg:justify-between">
          <div className="gap-space-xs flex flex-col">
            <Esqueleto className="h-9 w-44" />
            <Esqueleto className="h-4 w-72" />
          </div>
          <Esqueleto className="h-13 w-full rounded-xl lg:w-72" />
        </div>

        <div className="gap-space-lg lg:gap-space-md grid grid-cols-1 items-start lg:grid-cols-2 xl:grid-cols-[24rem_minmax(0,1fr)]">
          <Card>
            <Esqueleto className="h-4 w-28" />
            <Esqueleto className="h-10 w-40" />
            <Esqueleto className="h-2 w-full rounded-full" />
            <Esqueleto className="h-4 w-48" />
          </Card>

          <Card className="p-space-sm gap-space-md">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="gap-space-xs flex flex-col">
                <div className="flex items-baseline justify-between">
                  <Esqueleto className="h-4 w-28" />
                  <Esqueleto className="h-4 w-24" />
                </div>
                <Esqueleto className="h-2 w-full rounded-full" />
              </div>
            ))}
          </Card>
        </div>
      </div>
    </Cargando>
  )
}
