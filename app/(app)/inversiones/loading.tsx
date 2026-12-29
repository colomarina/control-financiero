import { Cargando, Card, Esqueleto } from '@/components/ds'

/** La silueta de Inversiones: el valor, las dos cards del costado y los grupos. */
export default function CargandoInversiones() {
  return (
    <Cargando>
      <div data-ancho="completo" className="gap-space-md mx-auto flex w-full max-w-[70rem] flex-col">
        <div className="flex items-center justify-between">
          <Esqueleto className="h-10 w-40" />
          <Esqueleto className="h-11 w-36 lg:w-52" />
        </div>
        <div className="gap-space-md grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <Card>
            <Esqueleto className="h-6 w-40" />
            <Esqueleto className="h-16 w-48" />
            <Esqueleto className="mt-space-sm h-4 w-full" />
            <Esqueleto className="h-12 w-full" />
          </Card>
          <div className="gap-space-md grid">
            {[0, 1].map((i) => (
              <Card key={i}>
                <Esqueleto className="h-6 w-32" />
                <Esqueleto className="h-7 w-56" />
                <Esqueleto className="h-5 w-full" />
              </Card>
            ))}
          </div>
        </div>
        <Card>
          <Esqueleto className="h-6 w-28" />
          {[0, 1, 2, 3].map((i) => (
            <Esqueleto key={i} className="h-14 w-full" />
          ))}
        </Card>
      </div>
    </Cargando>
  )
}
