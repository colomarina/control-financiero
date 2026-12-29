import { Cargando, Card, Esqueleto } from '@/components/ds'

/** La silueta del formulario: las tres opciones, los campos y el botón. */
export default function CargandoOperacion() {
  return (
    <Cargando>
      <Esqueleto className="h-8 w-48" />
      <Esqueleto className="h-13 w-full" />
      <Card className="gap-space-md">
        {[0, 1, 2].map((i) => (
          <Esqueleto key={i} className="h-14 w-full" />
        ))}
        <Esqueleto className="h-12 w-full" />
      </Card>
    </Cargando>
  )
}
