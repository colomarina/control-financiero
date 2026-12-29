import { getConfig } from '@/lib/db/config'
import { getTodosLosComercios, getCategorias } from '@/lib/db/comercios'
import { usuarioActual } from '@/lib/db/client'
import { getTarjetas } from '@/lib/db/tarjetas'
import { FormConfig } from '@/components/FormConfig'
import { FormPassword } from '@/components/FormPassword'
import { CatalogoComercios } from '@/components/CatalogoComercios'
import { AltaComercio } from '@/components/AltaComercio'
import { Seccion } from '@/components/Seccion'
import { Tarjetas } from '@/components/Tarjetas'

/**
 * Configuración, en secciones plegables.
 *
 * Apiladas y abiertas, las cinco secciones obligaban a scrollear tres
 * pantallas para llegar al catálogo —que es lo que más se toca— y dejaban el
 * cambio de contraseña debajo de la lista entera de comercios. Plegadas, la
 * pantalla entra de una y cada cosa está a un tap.
 *
 * El catálogo arranca abierto porque es la sección que se usa seguido; los
 * parámetros se tocan un par de veces por año.
 */
export default async function ConfigPage() {
  const [config, comercios, categorias, usuario, tarjetas] = await Promise.all([
    getConfig(),
    getTodosLosComercios(),
    getCategorias(),
    usuarioActual(),
    getTarjetas(),
  ])

  const activos = comercios.filter((c) => c.activo).length

  return (
    <div
      data-ancho="completo"
      className="gap-space-md mx-auto flex w-full flex-col lg:max-w-[70rem]"
    >
      <header>
        <h1 className="text-headline-lg-mobile text-on-surface">Configuración</h1>
      </header>

      {/* Igual que en Presupuesto: una columna en el celular; en desktop, los
          ajustes a la izquierda y el catálogo en las dos filas de la derecha. */}
      <div className="gap-space-md grid grid-cols-1 items-start lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
        <div className="gap-space-md flex min-w-0 flex-col lg:col-start-1">
          <FormConfig config={config} />
        </div>

        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <Seccion titulo="Catálogo" contador={`${activos} activos`} abierta>
            <AltaComercio categorias={categorias} />
            <CatalogoComercios comercios={comercios} categorias={categorias} />
          </Seccion>
        </div>

        <div className="gap-space-md flex min-w-0 flex-col lg:col-start-1">
          <Seccion titulo="Tarjetas" contador={`${tarjetas.filter((t) => t.activa).length} activas`}>
            <Tarjetas tarjetas={tarjetas} />
          </Seccion>

          <Seccion titulo="Cuenta" contador={usuario?.email ?? undefined}>
            <FormPassword email={usuario?.email ?? ''} />
          </Seccion>
        </div>
      </div>
    </div>
  )
}
