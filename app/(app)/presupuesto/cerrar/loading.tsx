import { Cargando, Card, Esqueleto } from '@/components/ds'

/** Fallback del cierre: encabezado, las líneas con su casilla y el botón. */
export default function CargandoCierre() {
  return (
    <Cargando>
      <div data-tarea className="gap-space-sm flex flex-col">
        <Esqueleto className="h-5 w-28" />
        <Esqueleto className="h-8 w-48" />
        <Esqueleto className="h-4 w-64" />
      </div>

      <Card className="p-space-sm gap-0">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="gap-space-md px-space-sm flex h-[60px] items-center">
            <Esqueleto className="size-[22px]" />
            <div className="gap-space-xs flex flex-1 flex-col">
              <Esqueleto className="h-4 w-24" />
              <Esqueleto className="h-3 w-16" />
            </div>
            <Esqueleto className="h-4 w-16" />
          </div>
        ))}
      </Card>
    </Cargando>
  )
}
