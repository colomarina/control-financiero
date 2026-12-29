import { Cargando, Card, Esqueleto } from '@/components/ds'

/** Fallback del simulador: el encabezado y el formulario de tres campos. */
export default function CargandoSimulador() {
  return (
    <Cargando>
      <div data-ancho="completo" className="gap-space-xs mx-auto flex w-full flex-col lg:max-w-[56rem]">
        <Esqueleto className="h-8 w-40" />
        <Esqueleto className="h-4 w-64" />
      </div>
      <div className="gap-space-md mx-auto w-full lg:grid lg:max-w-[56rem] lg:grid-cols-2 lg:items-start">
        <Card className="gap-space-md">
          <Esqueleto className="h-12 w-full" />
          <Esqueleto className="h-12 w-full" />
          <Esqueleto className="h-12 w-full" />
          <Esqueleto className="h-12 w-full rounded-lg" />
        </Card>
        <Card className="hidden lg:flex">
          <Esqueleto className="h-6 w-40" />
          <Esqueleto className="h-10 w-full" />
        </Card>
      </div>
    </Cargando>
  )
}
