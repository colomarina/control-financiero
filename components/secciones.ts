/**
 * Las secciones de la app, en un solo lugar.
 *
 * Las muestran tres menús —la bottom-nav y el menú del encabezado en el
 * celular, la barra lateral en desktop— y cada uno elige cuáles. Una sección
 * nueva se agrega acá: con una lista por menú, alguno siempre queda viejo.
 */
export interface Seccion {
  href: string
  etiqueta: string
  icono: string
}

const ESTE_MES: Seccion = { href: '/', etiqueta: 'Este mes', icono: 'dashboard' }
const PRESUPUESTO: Seccion = {
  href: '/presupuesto',
  etiqueta: 'Presupuesto',
  icono: 'account_balance_wallet',
}
const FIJOS: Seccion = { href: '/fijos', etiqueta: 'Fijos', icono: 'event_repeat' }
const HISTORIAL: Seccion = { href: '/historial', etiqueta: 'Historial', icono: 'trending_up' }
const INVERSIONES: Seccion = { href: '/inversiones', etiqueta: 'Inversiones', icono: 'potted_plant' }
const SIMULADOR: Seccion = { href: '/simular', etiqueta: 'Simulador', icono: 'calculate' }
const CONFIG: Seccion = { href: '/config', etiqueta: 'Configuración', icono: 'settings' }

/** Lo de todos los días: los cuatro tabs, con el FAB al medio. */
export const TABS_CELULAR = [ESTE_MES, PRESUPUESTO, FIJOS, HISTORIAL]

/** Lo que se usa poco: el menú del encabezado. */
export const MENU_CELULAR = [INVERSIONES, SIMULADOR, CONFIG]

/** Desktop: entra todo. "Fijos" va completo porque acá hay lugar. */
export const NAV_LATERAL = [
  ESTE_MES,
  PRESUPUESTO,
  { ...FIJOS, etiqueta: 'Fijos y cuotas' },
  HISTORIAL,
  INVERSIONES,
  SIMULADOR,
]

/** Al pie de la barra lateral, separado de las secciones. */
export const NAV_LATERAL_PIE = [CONFIG]
