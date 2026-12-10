import { AlertTriangle, Info, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

/*
 * Piezas comunes para el contenido de cualquier modal (sobre <Modal />).
 *   <Modal title subtitle>
 *     <ModalResumen items=[...] />
 *     <ModalSeccion titulo="...">  campos  </ModalSeccion>
 *     <ModalAviso tono="info">...</ModalAviso>
 *     <ModalAcciones> botones </ModalAcciones>
 *   </Modal>
 */

// ─── Resumen: tarjetas de cifras clave ──────────────────────────────────────

export type TonoResumen = 'neutro' | 'exito' | 'alerta'

export interface ItemResumen {
  label: string
  value: React.ReactNode
  tono?: TonoResumen
  /** Ocupa todo el ancho de la fila. */
  destacado?: boolean
}

const tonoValor: Record<TonoResumen, string> = {
  neutro: 'text-foreground',
  exito: 'text-emerald-600 dark:text-emerald-400',
  alerta: 'text-destructive',
}

export const ModalResumen = ({ items, className }: { items: ItemResumen[]; className?: string }) => (
  <dl className={cn('grid grid-cols-2 gap-2.5', className)}>
    {items.map((item) => (
      <div
        key={item.label}
        className={cn(
          'rounded-xl border border-border/70 bg-muted/30 px-4 py-3',
          item.destacado && 'col-span-2 bg-background shadow-xs',
        )}
      >
        <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{item.label}</dt>
        <dd
          className={cn(
            'mt-1 font-mono font-bold tabular-nums leading-tight',
            item.destacado ? 'text-2xl' : 'text-base',
            tonoValor[item.tono ?? 'neutro'],
          )}
        >
          {item.value}
        </dd>
      </div>
    ))}
  </dl>
)

// ─── Sección con título ─────────────────────────────────────────────────────

export const ModalSeccion = ({ titulo, children, className }: { titulo: string; children: React.ReactNode; className?: string }) => (
  <section className={cn('space-y-3', className)}>
    <h3 className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {titulo}
      <span className="h-px flex-1 bg-border/70" />
    </h3>
    {children}
  </section>
)

// ─── Campo: etiqueta + control + ayuda/error ───────────────────────────────

export const campoClase =
  'flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm transition-colors ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60'

export const ModalCampo = ({
  id, label, ayuda, error, children,
}: { id: string; label: string; ayuda?: React.ReactNode; error?: React.ReactNode; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <label htmlFor={id} className="text-sm font-semibold text-foreground">{label}</label>
    {children}
    {error ? (
      <p role="alert" className="text-xs font-medium text-destructive">{error}</p>
    ) : ayuda ? (
      <p className="text-xs text-muted-foreground">{ayuda}</p>
    ) : null}
  </div>
)

// ─── Aviso: bloque de color para informar o advertir ───────────────────────

export type TonoAviso = 'info' | 'alerta' | 'error'

const avisoEstilo: Record<TonoAviso, { box: string; Icono: typeof Info }> = {
  info: { box: 'border-sky-500/25 bg-sky-500/8 text-sky-900 dark:text-sky-200', Icono: Info },
  alerta: { box: 'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200', Icono: AlertTriangle },
  error: { box: 'border-destructive/30 bg-destructive/10 text-destructive', Icono: XCircle },
}

export const ModalAviso = ({ tono = 'info', children }: { tono?: TonoAviso; children: React.ReactNode }) => {
  const { box, Icono } = avisoEstilo[tono]
  return (
    <div role={tono === 'error' ? 'alert' : undefined} className={cn('flex gap-2.5 rounded-xl border px-3.5 py-3 text-sm leading-relaxed', box)}>
      <Icono className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

// ─── Acciones: pie del modal ────────────────────────────────────────────────

export const ModalAcciones = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn('-mx-[22px] -mb-[22px] mt-2 flex flex-wrap items-center justify-end gap-2 border-t border-border/70 bg-muted/20 px-[22px] py-4', className)}>
    {children}
  </div>
)
