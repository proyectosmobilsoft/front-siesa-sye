import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Pestanas, type Pestana } from './pestanas'

/**
 * Marco de página con pestañas (el formato de Egreso y Recibo de Caja): página `.nu` centrada,
 * una tarjeta blanca que envuelve todo, la barra de pestañas arriba con indicadores a la derecha
 * y el contenido de la pestaña debajo. Úsese en vez de repetir esos contenedores en cada página.
 *
 *   <MarcoPestanas value={tab} onChange={setTab} items={[...]} extra={<Chip>Total: 12</Chip>}>
 *     {tab === 'a' && <ContenidoA />}
 *   </MarcoPestanas>
 */
interface MarcoPestanasProps<T extends string> {
    items: Pestana<T>[]
    value: T
    onChange: (id: T) => void
    /** Indicadores o botones a la derecha de las pestañas. */
    extra?: ReactNode
    children: ReactNode
    className?: string
}

export function MarcoPestanas<T extends string>({ items, value, onChange, extra, children, className }: MarcoPestanasProps<T>) {
    return (
        <div className={cn('nu w-full space-y-6 p-4 xl:[zoom:1.12] 2xl:[zoom:1.15]', className)}>
            <div className="space-y-6 nu-card">
                <div className="flex flex-wrap items-center gap-3 px-4 pt-4">
                    <Pestanas items={items} value={value} onChange={onChange} />
                    {extra && <div className="ml-auto flex flex-wrap items-center gap-2 text-xs">{extra}</div>}
                </div>
                <div className="min-w-0">{children}</div>
            </div>
        </div>
    )
}
