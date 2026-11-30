import type { LucideIcon } from 'lucide-react'
import { Ban, Banknote, CheckCheck, Clock, FilePlus2, FileText, Hourglass, Send, ShieldCheck, ThumbsUp, XCircle } from 'lucide-react'
import type { HistorialEgreso } from '@/api/types'
import { cn } from '@/lib/utils'
import { formatters } from '@/utils/formatters'

// Línea de tiempo del egreso: quién hizo cada paso y cuándo (sale de ant_historial).

interface Paso {
    titulo: string
    icono: LucideIcon
    color: string // clases del círculo
    detalle?: string | null
}

/** Caja del desembolso a partir de la observación guardada ("Desembolso PCE-001-11 desde CAJA GENERAL 001 (tercero ...)"). */
export const cajaDelHistorial = (h?: HistorialEgreso) => h?.observacion?.match(/desde (.+?)(?: \(|$)/)?.[1]?.trim() ?? null
export const pceDelHistorial = (h?: HistorialEgreso) => h?.observacion?.match(/(P[A-Z]{2}-\d{3}-\d+)/)?.[1] ?? null

/** Paso del historial en que se autorizó el egreso (quien aprueba). */
export const pasoAutorizacion = (historial: HistorialEgreso[]) =>
    historial.find((h) => h.movimiento === 'CAMBIO_ESTADO' && ['AUTORIZADA', 'APROBADA'].includes(String(h.estado_nuevo).toUpperCase()))
export const pasoDesembolso = (historial: HistorialEgreso[]) =>
    historial.find((h) => h.movimiento === 'CAMBIO_ESTADO' && String(h.estado_nuevo).toUpperCase() === 'DESEMBOLSADO')

const VERDE = 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ring-emerald-500/30'
const AZUL = 'bg-sky-500/15 text-sky-600 dark:text-sky-400 ring-sky-500/30'
const PRIMARIO = 'bg-primary/15 text-primary ring-primary/30'
const AMBAR = 'bg-amber-500/15 text-amber-600 dark:text-amber-400 ring-amber-500/30'
const ROJO = 'bg-red-500/15 text-red-600 dark:text-red-400 ring-red-500/30'
const VIOLETA = 'bg-violet-500/15 text-violet-600 dark:text-violet-400 ring-violet-500/30'

function describir(h: HistorialEgreso): Paso {
    const estado = String(h.estado_nuevo ?? '').toUpperCase()
    const obs = h.observacion
    switch (h.movimiento) {
        case 'CREACION':
            return { titulo: 'Solicitó el egreso', icono: FilePlus2, color: AZUL, detalle: obs }
        case 'DISPERSION':
            return { titulo: 'Repartió entre conductores', icono: Send, color: VIOLETA, detalle: obs }
        case 'LEGALIZACION_REVISADA':
            return { titulo: 'Dio visto bueno a la legalización', icono: CheckCheck, color: AZUL, detalle: obs?.replace(/^LEGALIZACION_REVISADA · /, '') }
        case 'LEGALIZACION_APROBADA':
            return { titulo: 'Aprobó la legalización', icono: ThumbsUp, color: VERDE, detalle: obs?.replace(/^LEGALIZACION_APROBADA · /, '') }
        case 'LEGALIZACION_ENVIADA_CONTABILIDAD':
            return { titulo: 'Envió la legalización a SIESA', icono: FileText, color: PRIMARIO, detalle: obs }
        case 'LEGALIZACION_RECHAZADA':
            return { titulo: 'Rechazó la legalización', icono: XCircle, color: ROJO, detalle: obs?.replace(/^LEGALIZACION_RECHAZADA · /, '') }
    }
    if (estado === 'AUTORIZADA' || estado === 'APROBADA') return { titulo: 'Autorizó el egreso', icono: ShieldCheck, color: VERDE, detalle: obs }
    if (estado === 'DESEMBOLSADO') {
        const pce = pceDelHistorial(h)
        const caja = cajaDelHistorial(h)
        return { titulo: 'Desembolsó', icono: Banknote, color: PRIMARIO, detalle: [pce, caja].filter(Boolean).join(' · ') || obs }
    }
    if (estado === 'RECHAZADA') return { titulo: 'Rechazó el egreso', icono: XCircle, color: ROJO, detalle: obs }
    if (estado.includes('ESPERA')) return { titulo: 'Quedó esperando efectivo', icono: Hourglass, color: AMBAR, detalle: obs }
    if (estado === 'ANULADA' || estado === 'ANULADO') return { titulo: 'Anuló el egreso', icono: Ban, color: ROJO, detalle: obs }
    const texto = h.movimiento.replace(/_/g, ' ').toLowerCase()
    return { titulo: texto.charAt(0).toUpperCase() + texto.slice(1) + (estado ? ` → ${estado.toLowerCase()}` : ''), icono: Clock, color: 'bg-muted text-muted-foreground ring-border', detalle: obs }
}

/** Pasos principales que aún no ocurren (se pintan apagados para que se vea lo que falta). */
function pendientes(historial: HistorialEgreso[]): string[] {
    const estados = historial.map((h) => String(h.estado_nuevo ?? '').toUpperCase())
    if (estados.some((e) => ['RECHAZADA', 'ANULADA', 'ANULADO'].includes(e))) return []
    const falta: string[] = []
    if (!pasoAutorizacion(historial)) falta.push('Autorización')
    if (!pasoDesembolso(historial)) falta.push('Desembolso de tesorería')
    if (!historial.some((h) => h.movimiento === 'DISPERSION')) falta.push('Reparto entre conductores')
    if (!historial.some((h) => h.movimiento === 'LEGALIZACION_ENVIADA_CONTABILIDAD')) falta.push('Legalización en SIESA')
    return falta
}

export const LineaTiempoEgreso = ({ historial }: { historial: HistorialEgreso[] }) => {
    const falta = pendientes(historial)
    return (
        <ol className="relative">
            {historial.map((h, i) => {
                const p = describir(h)
                const Icono = p.icono
                const ultimo = i === historial.length - 1 && falta.length === 0
                return (
                    <li key={h.id} className="relative flex gap-4 pb-5 last:pb-0">
                        {!ultimo && <span className="absolute left-[17px] top-9 h-[calc(100%-2rem)] w-px bg-border" aria-hidden />}
                        <span className={cn('relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-4 ring-offset-0', p.color)}>
                            <Icono className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1 pt-0.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                                <p className="text-[15px] font-semibold text-foreground">{p.titulo}</p>
                                <time className="font-mono text-xs text-muted-foreground">{formatters.dateTime(h.created_at)}</time>
                            </div>
                            <p className="text-[13px] font-medium text-foreground/80">{h.usuario_nombre ?? 'Usuario desconocido'}</p>
                            {p.detalle && <p className="mt-0.5 text-[13px] text-muted-foreground">{p.detalle}</p>}
                        </div>
                    </li>
                )
            })}
            {falta.map((f, i) => (
                <li key={f} className="relative flex gap-4 pb-5 last:pb-0 opacity-60">
                    {i < falta.length - 1 && <span className="absolute left-[17px] top-9 h-[calc(100%-2rem)] w-px border-l border-dashed border-border" aria-hidden />}
                    <span className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-border bg-card text-muted-foreground">
                        <Clock className="h-4 w-4" />
                    </span>
                    <div className="pt-2">
                        <p className="text-[15px] text-muted-foreground">Pendiente: {f}</p>
                    </div>
                </li>
            ))}
        </ol>
    )
}
