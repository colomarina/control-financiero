import { Cargando, Card, Esqueleto } from '@/components/ds'

/**
 * Fallback de Historial: el promedio y las cuatro secciones plegadas.
 *
 * Reserva la forma real de la pantalla —en el celular, secciones cerradas; en
 * desktop, el gráfico y el reparto al costado—
 * para que al llegar los datos nada salte de lugar.
 */
export default function CargandoHistorial() {
  return (
    <Cargando>
      <div
        data-ancho="completo"
        className="gap-space-md mx-auto flex w-full flex-col lg:max-w-[70rem]"
      >
        <div className="gap-space-xs flex flex-col">
          <Esqueleto className="h-9 w-40" />
          <Esqueleto className="h-4 w-36" />
        </div>

        <div className="gap-space-md flex flex-col lg:hidden">
          <Card>
            <Esqueleto className="h-4 w-36" />
            <Esqueleto className="h-10 w-48" />
            <Esqueleto className="h-4 w-full" />
          </Card>

          {/* Las cuatro secciones: título a la izquierda, contador a la derecha. */}
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="p-space-md">
              <div className="gap-space-sm flex items-center">
                <Esqueleto className="h-6 max-w-32 flex-1" />
                <Esqueleto className="h-4 w-24" />
                <Esqueleto className="size-5 shrink-0 rounded-full" />
              </div>
            </Card>
          ))}
        </div>

        <div className="gap-space-md hidden items-start lg:grid xl:grid-cols-[minmax(0,1fr)_22rem]">
          <Card className="gap-space-md">
            <Esqueleto className="h-6 w-36" />
            <Esqueleto className="h-11 w-56" />
            <Esqueleto className="h-62 w-full" />
          </Card>
          <Card className="gap-space-md">
            <Esqueleto className="h-6 w-28" />
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <Esqueleto key={i} className="h-8 w-full" />
            ))}
          </Card>
        </div>
      </div>
    </Cargando>
  )
}
