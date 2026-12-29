import { Cargando, Card, Esqueleto } from '@/components/ds'

/** La silueta del formulario: los campos y el botón. */
export default function CargandoEdicion() {
  return (
    <Cargando>
      <Esqueleto className="h-8 w-48" />
      <Card className="gap-space-md">
        {[0, 1, 2].map((i) => (
          <Esqueleto key={i} className="h-14 w-full" />
        ))}
        <Esqueleto className="h-12 w-full" />
      </Card>
    </Cargando>
  )
}
