import { useQuery } from '@tanstack/react-query'
import {
    Banknote,
    Building2,
    CreditCard,
    FileText,
    Landmark,
    Loader2,
    MessageSquare,
    Receipt,
    ShieldCheck,
    User,
    Wallet,
} from 'lucide-react'
import { anticiposOperativosApi } from '@/api/anticiposOperativos'
import type { AnticipoOperativo } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { DesembolsosLista } from './DesembolsosLista'
import {
    LineaTiempoEgreso,
    cajaDelHistorial,
    pasoAutorizacion,
    pasoDesembolso,
} from '@/components/egreso/LineaTiempoEgreso'
import { cn } from '@/lib/utils'
import { formatters } from '@/utils/formatters'

interface DetalleEgresoModalProps {
    anticipo: AnticipoOperativo
    onClose: () => void
    estadoBadgeClass: string
    estadoEtiqueta?: string
    prioridadBadgeClass: string
}

const iniciales = (nombre?: string | null) => {
    if (!nombre) return '?'
    return nombre
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('')
}

const capitalizarNombre = (texto?: string | null) => {
    if (!texto) return null
    return texto
        .trim()
        .split(/\s+/)
        .map((p) => (p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : ''))
        .join(' ')
}

export const DetalleEgresoModal = ({
    anticipo,
    onClose,
    estadoBadgeClass,
    estadoEtiqueta,
    prioridadBadgeClass,
}: DetalleEgresoModalProps) => {
    const historialQ = useQuery({
        queryKey: ['anticipos-operativos', 'historial', anticipo.id],
        queryFn: () => anticiposOperativosApi.historialEgreso(anticipo.id),
        staleTime: 15 * 1000,
    })

    const historial = historialQ.data ?? []
    const autorizo = pasoAutorizacion(historial)
    const desembolso = pasoDesembolso(historial)
    const cajaNombre =
        cajaDelHistorial(desembolso) ??
        (anticipo.desembolso_caja ? `Caja ${anticipo.desembolso_caja}` : null)
    const quienDesembolso = desembolso?.usuario_nombre ?? anticipo.desembolso_usuario_nombre ?? null
    const tieneDesembolso = Boolean(anticipo.desembolso_docto || quienDesembolso)

    const solicitado = Number(anticipo.valor_solicitado) || 0
    const distribuido = Number(anticipo.valor_distribuido) || 0
    const porcentajeDistribuido =
        solicitado > 0 ? Math.min(100, Math.round((distribuido / solicitado) * 100)) : 0
    const pendienteDistribuir = Math.max(0, solicitado - distribuido)

    const esTransferencia = anticipo.forma_entrega?.toLowerCase().includes('transfer')

    return (
        <Modal
            isOpen
            onClose={onClose}
            className="max-w-4xl"
            title={
                <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xl tracking-tight">Egreso #{anticipo.numero_anticipo}</span>
                    <span
                        className={cn(
                            'inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold tracking-wide',
                            estadoBadgeClass
                        )}
                    >
                        {estadoEtiqueta ?? anticipo.estado}
                    </span>
                    {anticipo.prioridad && (
                        <span
                            className={cn(
                                'inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold',
                                prioridadBadgeClass
                            )}
                        >
                            {anticipo.prioridad}
                        </span>
                    )}
                </div>
            }
            subtitle={
                <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px]">
                    <span>Solicitado el {formatters.dateTime(anticipo.fecha_solicitud)}</span>
                    {anticipo.area_departamento && (
                        <>
                            <span aria-hidden>·</span>
                            <span>{anticipo.area_departamento}</span>
                        </>
                    )}
                </span>
            }
        >
            <div className="space-y-5">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                    {/* Columna izquierda: resumen financiero, datos y desembolso */}
                    <div className="space-y-4 lg:col-span-7">
                        {/* Resumen financiero */}
                        <div className="rounded-xl border border-border bg-muted/25 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        <Wallet className="h-4 w-4 text-primary" />
                                        Valor del egreso
                                    </div>
                                    <p className="font-mono text-[28px] font-bold leading-tight tracking-tight tabular-nums text-foreground">
                                        {formatters.currency(solicitado)}
                                    </p>
                                </div>

                                {solicitado > 0 && (
                                    porcentajeDistribuido >= 100 ? (
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                            <Banknote className="h-3.5 w-3.5" />
                                            100% distribuido
                                        </span>
                                    ) : distribuido === 0 ? (
                                        <span className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                                            Sin distribuir
                                        </span>
                                    ) : (
                                        <div className="text-right">
                                            <p className="text-xs text-muted-foreground">Distribuido</p>
                                            <p className="font-mono text-base font-bold tabular-nums text-foreground">
                                                {formatters.currency(distribuido)}
                                            </p>
                                        </div>
                                    )
                                )}
                            </div>

                            {solicitado > 0 && distribuido > 0 && porcentajeDistribuido < 100 && (
                                <div className="mt-3.5 space-y-1.5 border-t border-border/60 pt-3">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-medium text-muted-foreground">
                                            Avance de distribución
                                        </span>
                                        <span className="font-mono font-semibold tabular-nums text-foreground">
                                            {porcentajeDistribuido}%
                                            <span className="ml-1.5 font-sans font-normal text-muted-foreground">
                                                ({formatters.currency(pendienteDistribuir)} por distribuir)
                                            </span>
                                        </span>
                                    </div>
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                        <div
                                            className="h-full rounded-full bg-primary transition-all duration-300"
                                            style={{ width: `${porcentajeDistribuido}%` }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Información general */}
                        <div className="rounded-xl border border-border bg-card p-4">
                            <p className="mb-3.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Información de la solicitud
                            </p>
                            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                                        {iniciales(anticipo.usuario_nombre)}
                                    </span>
                                    <div className="min-w-0">
                                        <dt className="text-xs text-muted-foreground">Solicitante</dt>
                                        <dd className="truncate text-[15px] font-medium text-foreground">
                                            {capitalizarNombre(anticipo.usuario_nombre) ?? 'Sin valor'}
                                        </dd>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                        <ShieldCheck className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0">
                                        <dt className="text-xs text-muted-foreground">Aprobó</dt>
                                        <dd className="truncate text-[15px] font-medium text-foreground">
                                            {historialQ.isLoading ? (
                                                <span className="text-muted-foreground">Cargando…</span>
                                            ) : autorizo?.usuario_nombre ? (
                                                capitalizarNombre(autorizo.usuario_nombre)
                                            ) : (
                                                <span className="italic text-muted-foreground">
                                                    Pendiente de autorización
                                                </span>
                                            )}
                                        </dd>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                                        <Building2 className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0">
                                        <dt className="text-xs text-muted-foreground">Área / Departamento</dt>
                                        <dd className="truncate text-[15px] font-medium text-foreground">
                                            {anticipo.area_departamento || '—'}
                                        </dd>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                                        {esTransferencia ? (
                                            <CreditCard className="h-4 w-4" />
                                        ) : (
                                            <Banknote className="h-4 w-4" />
                                        )}
                                    </span>
                                    <div className="min-w-0">
                                        <dt className="text-xs text-muted-foreground">Forma de entrega</dt>
                                        <dd className="truncate text-[15px] font-medium text-foreground">
                                            {anticipo.forma_entrega || '—'}
                                        </dd>
                                    </div>
                                </div>
                            </dl>
                        </div>

                        {/* Motivo general */}
                        <div className="rounded-xl border border-border/80 bg-muted/30 p-4">
                            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                <FileText className="h-3.5 w-3.5" />
                                Motivo general
                            </div>
                            <p className="text-[15px] leading-relaxed text-foreground">
                                {anticipo.motivo_general ? (
                                    anticipo.motivo_general
                                ) : (
                                    <span className="italic text-muted-foreground">Sin motivo registrado</span>
                                )}
                            </p>
                        </div>

                        {/* Observaciones financieras */}
                        {anticipo.observaciones_financieras && (
                            <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
                                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                                    <MessageSquare className="h-3.5 w-3.5" />
                                    Observaciones financieras
                                </div>
                                <p className="text-[15px] leading-relaxed text-foreground">
                                    {anticipo.observaciones_financieras}
                                </p>
                            </div>
                        )}

                        {/* Desembolsos parciales: total, desembolsado, saldo y cada PCE */}
                        <DesembolsosLista anticipoId={anticipo.id} />

                        {/* Desembolso */}
                        {tieneDesembolso && !(anticipo.desembolso_docto) && (
                            <div className="rounded-xl border border-teal-500/25 bg-teal-500/[0.04] p-4 dark:border-teal-500/30 dark:bg-teal-500/10">
                                <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                                        <Landmark className="h-4 w-4" />
                                        Desembolso en tesorería
                                    </div>
                                    {anticipo.desembolso_docto && (
                                        <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-500/30 bg-background px-2.5 py-0.5 font-mono text-[13px] font-semibold text-foreground">
                                            <Receipt className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                                            {anticipo.desembolso_docto}
                                        </span>
                                    )}
                                </div>
                                <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                                    <div>
                                        <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                                            <User className="h-3.5 w-3.5" />
                                            Desembolsó
                                        </dt>
                                        <dd className="mt-0.5 text-[15px] font-medium text-foreground">
                                            {capitalizarNombre(quienDesembolso) ?? '—'}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-muted-foreground">Caja</dt>
                                        <dd className="mt-0.5 text-[15px] font-medium text-foreground">
                                            {cajaNombre ?? '—'}
                                        </dd>
                                    </div>
                                    {anticipo.desembolso_fecha && (
                                        <div>
                                            <dt className="text-xs text-muted-foreground">Fecha</dt>
                                            <dd className="mt-0.5 text-[15px] font-medium tabular-nums text-foreground">
                                                {formatters.dateTime(anticipo.desembolso_fecha)}
                                            </dd>
                                        </div>
                                    )}
                                </dl>
                            </div>
                        )}
                    </div>

                    {/* Columna derecha: trazabilidad */}
                    <div className="flex flex-col rounded-xl border border-border bg-muted/20 p-4 lg:col-span-5">
                        <div className="mb-4 flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Trazabilidad
                            </p>
                            {!historialQ.isLoading && !historialQ.isError && (
                                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                                    {historial.length} {historial.length === 1 ? 'evento' : 'eventos'}
                                </span>
                            )}
                        </div>
                        {historialQ.isLoading ? (
                            <div className="flex flex-1 items-center justify-center py-8">
                                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                            </div>
                        ) : historialQ.isError ? (
                            <p className="py-4 text-sm text-destructive">
                                No se pudo cargar el historial del egreso.
                            </p>
                        ) : (
                            <LineaTiempoEgreso historial={historial} />
                        )}
                    </div>
                </div>

                {/* Pie con metadatos de auditoría y acción cerrar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3.5">
                    <p className="text-xs tabular-nums text-muted-foreground">
                        Creado {formatters.dateTime(anticipo.created_at)}
                        <span className="mx-1.5" aria-hidden>·</span>
                        Actualizado {formatters.dateTime(anticipo.updated_at)}
                    </p>
                    <Button onClick={onClose} variant="outline">
                        Cerrar
                    </Button>
                </div>
            </div>
        </Modal>
    )
}
