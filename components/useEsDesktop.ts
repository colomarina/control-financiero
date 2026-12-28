'use client'

import { useSyncExternalStore } from 'react'

/** El mismo corte que `lg` de Tailwind. */
const CONSULTA = '(min-width: 64rem)'

function suscribir(avisar: () => void) {
  const consulta = window.matchMedia(CONSULTA)
  consulta.addEventListener('change', avisar)
  return () => consulta.removeEventListener('change', avisar)
}

/**
 * Si la pantalla es de desktop. Es **solo para no montar** lo pesado —los
 * gráficos— en el celular, donde oculto mediría 0×0 y bajaría Recharts para
 * nada. Lo que se muestra o se oculta lo decide el CSS (`lg:`).
 */
export function useEsDesktop(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => window.matchMedia(CONSULTA).matches,
    () => false,
  )
}
