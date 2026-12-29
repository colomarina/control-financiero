import { Card, Esqueleto } from '@/components/ds'

/**
 * La silueta de `FormGasto`: importe, comercio, forma de pago. La usan las tres
 * pantallas que lo tienen. `data-tarea` esconde la bottom-nav desde el
 * esqueleto, para que no aparezca y desaparezca al llegar los datos.
 */
export function EsqueletoFormGasto() {
  return (
    <div data-tarea className="gap-space-md flex flex-col">
      <Card>
        <Esqueleto className="h-4 w-20" />
        <Esqueleto className="mx-auto my-2 h-11 w-32" />
      </Card>

      <Card>
        <Esqueleto className="h-4 w-24" />
        <div className="gap-space-sm grid grid-cols-2">
          <Esqueleto className="h-14" />
          <Esqueleto className="h-14" />
        </div>
        <Esqueleto className="h-11 w-full" />
        <Esqueleto className="h-9 w-full" />
      </Card>

      <Card>
        <Esqueleto className="h-4 w-28" />
        <div className="gap-space-sm grid grid-cols-2">
          <Esqueleto className="h-11" />
          <Esqueleto className="h-11" />
        </div>
        <Esqueleto className="h-11 w-full" />
        <Esqueleto className="h-11 w-full" />
        <Esqueleto className="h-11 w-full" />
      </Card>
    </div>
  )
}
