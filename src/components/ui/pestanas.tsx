import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Pestañas estilo píldora (el diseño de Egreso y Recibo de Caja). Úsese en toda la app en vez de
 * repetir los botones en cada página: así todas se ven igual y un cambio de estilo se hace aquí.
 *
 *   <Pestanas
 *     value={tab}
 *     onChange={setTab}
 *     items={[
 *       { id: 'egresos', etiqueta: 'Egresos', icono: Receipt },
 *       { id: 'documentos', etiqueta: 'Documentos', icono: FileText, contador: 12 },
 *       { id: 'dispersion', etiqueta: 'Dispersión', icono: Send, oculta: !puede(P.DISPERSAR_EGRESO) },
 *     ]}
 *   />
 *
 * `tamano="sm"` es para filtros pequeños dentro de una tarjeta (p. ej. Todos / App / SIESA).
 */
export interface Pestana<T extends string> {
    id: T
    etiqueta: ReactNode
    icono?: LucideIcon
    /** Número que se muestra al lado (p. ej. cuántos registros hay). */
    contador?: number
    /** Pinta el contador en rojo (algo que requiere atención, p. ej. incidentes). */
    contadorAlerta?: boolean
    /** Texto de ayuda al pasar el mouse. */
    titulo?: string
    deshabilitada?: boolean
    /** Si es true no se pinta (p. ej. por permisos). */
    oculta?: boolean
}

interface PestanasProps<T extends string> {
    items: Pestana<T>[]
    value: T
    onChange: (id: T) => void
    tamano?: 'md' | 'sm'
    className?: string
}

export function Pestanas<T extends string>({ items, value, onChange, tamano = 'md', className }: PestanasProps<T>) {
    const sm = tamano === 'sm'
    return (
        <div
            role="tablist"
            className={cn('inline-flex flex-wrap items-center gap-1 rounded-full bg-[var(--nu-fill)]', sm ? 'p-0.5' : 'min-h-11 p-1', className)}
        >
            {items
                .filter((p) => !p.oculta)
                .map(({ id, etiqueta, icono: Icono, contador, contadorAlerta, titulo, deshabilitada }) => {
                    const activa = value === id
                    return (
                        <button
                            key={id}
                            type="button"
                            role="tab"
                            aria-selected={activa}
                            disabled={deshabilitada}
                            title={titulo}
                            onClick={() => onChange(id)}
                            className={cn(
                                'flex items-center gap-2 whitespace-nowrap rounded-full font-semibold transition-all',
                                sm ? 'px-3 py-1 text-[11px]' : 'px-4 py-2 text-xs',
                                activa ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:bg-card/50 hover:text-foreground',
                                deshabilitada && 'cursor-not-allowed opacity-60 hover:bg-transparent hover:text-muted-foreground'
                            )}
                        >
                            {Icono && <Icono className={sm ? 'h-3 w-3' : 'h-3.5 w-3.5'} />}
                            {etiqueta}
                            {contador != null && (
                                <span className={cn('rounded-full px-1.5 font-mono text-[10px]', contadorAlerta ? 'bg-destructive font-black text-destructive-foreground' : 'bg-muted')}>
                                    {contador}
                                </span>
                            )}
                        </button>
                    )
                })}
        </div>
    )
}
