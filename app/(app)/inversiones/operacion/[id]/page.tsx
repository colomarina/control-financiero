import { notFound } from 'next/navigation'
import { getOperaciones } from '@/lib/db/inversiones'
import { infoDeActivo } from '@/lib/core/activos'
import { fechaLarga, hoyISO } from '@/lib/core/fechas'
import { Card } from '@/components/ds'
import { BotonBorrar, FormOperacion } from '@/components/inversiones/FormOperacion'

const TITULO = {
  inicial: 'Editar saldo inicial',
  compra: 'Editar compra',
  venta: 'Editar venta',
  cobro: 'Editar cobro',
}

export default async function EditarOperacionPage({ params }: PageProps<'/inversiones/operacion/[id]'>) {
  const { id } = await params
  const op = (await getOperaciones()).find((o) => o.id === id)
  if (!op) notFound()
  const { nombre } = infoDeActivo(op.ticker, op.clase)

  // Un cambio de cantidad no tiene importe ni precio que editar: si está mal, se borra.
  if (op.tipo === 'ajuste') {
    return (
      <div className="gap-space-lg flex flex-col">
        <h1 className="text-headline-lg-mobile text-on-surface">Cambio de cantidad</h1>
        <Card>
          <p className="text-body-md text-on-surface">
            Desde el {fechaLarga(op.fecha)} tenés {op.cantidad.toLocaleString('es-AR')} de {op.ticker}.
          </p>
        </Card>
        <BotonBorrar id={op.id} />
      </div>
    )
  }

  return (
    <div className="gap-space-lg flex flex-col">
      <h1 className="text-headline-lg-mobile text-on-surface">{TITULO[op.tipo]}</h1>
      <FormOperacion
        disponibles={[]}
        enCartera={[{ ticker: op.ticker, clase: op.clase, nombre }]}
        hoy={hoyISO()}
        tipoInicial={op.tipo}
        operacion={op}
      />
    </div>
  )
}
