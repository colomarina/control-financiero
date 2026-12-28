import type { ReactNode } from 'react'
import { Card } from '@/components/ds'
import { Icono } from '@/components/Icono'
import { LinkConEstado } from '@/components/LinkConEstado'
import { cn } from '@/lib/utils'

/** Una card del dashboard: título, un dato al margen y el link a su pantalla. */
export function Bloque({
  titulo,
  extra,
  ver,
  children,
  className,
}: {
  titulo: string
  extra?: ReactNode
  /** A dónde lleva y cómo se llama esa pantalla: "Ver historial". */
  ver?: { href: string; texto: string }
  children: ReactNode
  className?: string
}) {
  return (
    <Card className={cn('gap-space-md min-w-0', className)}>
      <div className="gap-space-sm flex min-h-6 items-center">
        <h2 className="text-headline-sm text-on-surface flex-1">{titulo}</h2>
        {extra}
        {ver && (
          <LinkConEstado
            href={ver.href}
            className="text-body-sm text-primary focus-visible:ring-primary shrink-0 rounded underline-offset-4 outline-none hover:underline focus-visible:ring-2"
            pendiente={
              <span className="gap-space-xs flex items-center">
                <Icono nombre="progress_activity" className="animate-spin text-[14px]" />
                {ver.texto}
              </span>
            }
          >
            {ver.texto}
          </LinkConEstado>
        )}
      </div>
      {children}
    </Card>
  )
}
