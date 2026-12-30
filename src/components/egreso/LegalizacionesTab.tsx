import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, Check, ExternalLink, FileText, Image as ImagenIcono, Loader2, RefreshCw, Send, ThumbsUp, X } from 'lucide-react'
import { anticiposOperativosApi } from '@/api/anticiposOperativos'
import type { Legalizacion, LegalizacionGasto } from '@/api/types'
import { API_ORIGIN } from '@/config/api'
import { Button } from '@/components/ui/button'
import { BuscadorPlaca } from './BuscadorPlaca'
import { Modal } from '@/components/ui/modal'
import { usePermiso } from '@/hooks/usePermiso'
import { cn } from '@/lib/utils'
import { Pestanas } from '@/components/ui/pestanas'
import { aviso } from '@/store/avisosStore'
import { formatters } from '@/utils/formatters'

// Legalizaciones de gastos de los conductores (lo mismo que se hace en la app):
//   POR APROBAR --(revisa: visto bueno, p. ej. Cristian)--> REVISADO --(aprueba: director, p. ej. Ricardo)--> APROBADO
//   Al aprobar se genera el PLC en SIESA (ENVIADO_CONTABILIDAD). Si SIESA falla queda APROBADO y se reintenta el envío.

const FILTROS = [
    ['POR LEGALIZAR', 'Pendiente por legalizar'],
    ['POR APROBAR', 'Registrado'],
    ['REVISADO', 'En legalización'],
    ['APROBADO', 'Autorizado'],
    ['ENVIADO_CONTABILIDAD', 'Saldado / cerrado'],
    ['RECHAZADO', 'Rechazado'],
] as const

const COLOR: Record<string, string> = {
    'POR LEGALIZAR': 'bg-orange-500/10 text-orange-700 dark:text-orange-400',
    'POR APROBAR': 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    REVISADO: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
    APROBADO: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    ENVIADO_CONTABILIDAD: 'bg-primary/10 text-primary',
    RECHAZADO: 'bg-red-500/10 text-red-700 dark:text-red-400',
}
const ETIQUETA: Record<string, string> = {
    'POR LEGALIZAR': 'Pendiente por legalizar',
    'POR APROBAR': 'Registrado', REVISADO: 'En legalización', APROBADO: 'Autorizado', ENVIADO_CONTABILIDAD: 'Saldado / cerrado', RECHAZADO: 'Rechazado',
}

export const LegalizacionesTab = () => {
    const { puede, P } = usePermiso()
    const queryClient = useQueryClient()
    const [filtro, setFiltro] = useState<string>('POR APROBAR')
    // Se guarda solo el id: el modal lee siempre la fila actual de la lista (no una copia vieja del clic).
    const [abiertaId, setAbiertaId] = useState<number | null>(null)
    const [foto, setFoto] = useState<string | null>(null)
    const [rechazandoItem, setRechazandoItem] = useState<LegalizacionGasto | null>(null)
    const [motivoItem, setMotivoItem] = useState('')
    const [errorRechazoItem, setErrorRechazoItem] = useState<string | null>(null)

    const lista = useQuery({
        queryKey: ['anticipos-operativos', 'legalizaciones'],
        // PENDIENTE y RECIBIDO se muestran juntos como «Pendiente por legalizar».
        queryFn: async () => (await anticiposOperativosApi.legalizaciones(['PENDIENTE', 'RECIBIDO', 'POR APROBAR', 'REVISADO', 'APROBADO', 'ENVIADO_CONTABILIDAD', 'RECHAZADO']))
            .map((l) => (l.estado === 'PENDIENTE' || l.estado === 'RECIBIDO' ? { ...l, estado: 'POR LEGALIZAR' } : l)),
        staleTime: 15 * 1000,
        refetchOnMount: 'always',
    })
    const abierta: Legalizacion | null = useMemo(() => (lista.data ?? []).find((l) => l.id === abiertaId) ?? null, [lista.data, abiertaId])
    const setAbierta = (l: Legalizacion | null) => setAbiertaId(l ? l.id : null)
    const gastos = useQuery({
        queryKey: ['anticipos-operativos', 'legalizaciones', abiertaId, 'gastos'],
        queryFn: () => anticiposOperativosApi.legalizacionGastos(abiertaId!),
        enabled: abiertaId !== null,
        staleTime: 0,
        refetchOnMount: 'always',
    })
    const gastosVisibles = (gastos.data ?? []).filter((g) => g.estado_revision !== 'ANULADO')
    const totalGastosAbierta = gastosVisibles.reduce(
        (total, g) => total + (g.estado_revision === 'RECHAZADO' ? 0 : g.valor), 0
    )

    const conteo = useMemo(() => {
        const c: Record<string, number> = {}
        for (const l of lista.data ?? []) c[l.estado] = (c[l.estado] ?? 0) + 1
        return c
    }, [lista.data])
    const visibles = useMemo(() => (lista.data ?? []).filter((l) => l.estado === filtro), [lista.data, filtro])
    const gastosPorLegalizacion = useQueries({
        queries: visibles.map((l) => ({
            queryKey: ['anticipos-operativos', 'legalizaciones', l.id, 'gastos'],
            queryFn: () => anticiposOperativosApi.legalizacionGastos(l.id),
            staleTime: 15 * 1000,
        })),
    })

    // Abre en la pestaña donde hay algo por hacer (la del permiso de quien entra); si el usuario ya eligió una, no se mueve.
    const [eligioFiltro, setEligioFiltro] = useState(false)
    useEffect(() => {
        if (eligioFiltro || !lista.data) return
        const orden = [
            ...(puede(P.REVISAR_LEGALIZACION) ? ['POR APROBAR'] : []),
            ...(puede(P.APROBAR_LEGALIZACION) ? ['REVISADO'] : []),
            'POR APROBAR', 'REVISADO', 'APROBADO',
        ]
        const destino = orden.find((e) => (conteo[e] ?? 0) > 0)
        if (destino && destino !== filtro) setFiltro(destino)
    }, [lista.data, conteo, eligioFiltro, filtro, puede, P])

    const accion = useMutation({
        mutationFn: ({ id, a, motivo }: { id: number; a: 'revisar' | 'aprobar' | 'rechazar' | 'enviar-contabilidad'; motivo?: string }) =>
            anticiposOperativosApi.legalizacionAccion(id, a, { motivo }),
        onSuccess: (r, v) => {
            if (r.envio_error) aviso.error(`Quedó aprobada, pero SIESA no recibió el PLC: ${r.envio_error}`, 'Falta enviar a contabilidad')
            else if (r.envio) {
                const sinGastos = (lista.data ?? []).find((l) => l.id === v.id)?.total_gastos === 0
                aviso.exito(sinGastos
                    ? `Dinero devuelto: PLC ${r.envio.docto} en SIESA por ${formatters.currency(r.envio.total)}`
                    : `PLC ${r.envio.docto} creado en SIESA por ${formatters.currency(r.envio.total)}`)
            }
            else aviso.exito(v.a === 'revisar' ? 'Visto bueno dado' : v.a === 'rechazar' ? 'Legalización rechazada' : 'Hecho')
            queryClient.invalidateQueries({ queryKey: ['anticipos-operativos'] })
            setAbierta(null)
        },
        onError: (e: unknown) => {
            const m = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
            aviso.error(m || 'No se pudo completar la acción')
        },
    })

    const rechazarItem = useMutation({
        mutationFn: ({ id, motivo }: { id: number; motivo: string }) =>
            anticiposOperativosApi.rechazarGastoLegalizacion(id, motivo),
        onSuccess: () => {
            aviso.exito('Ítem rechazado')
            setRechazandoItem(null)
            setMotivoItem('')
            setErrorRechazoItem(null)
            queryClient.invalidateQueries({ queryKey: ['anticipos-operativos', 'legalizaciones', abiertaId, 'gastos'] })
            queryClient.invalidateQueries({ queryKey: ['anticipos-operativos', 'legalizaciones'] })
        },
        onError: (e: unknown) => {
            const m = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
            setErrorRechazoItem(m || 'No se pudo rechazar el ítem')
        },
    })

    const abrirRechazoItem = (gasto: LegalizacionGasto) => {
        setRechazandoItem(gasto)
        setMotivoItem('')
        setErrorRechazoItem(null)
    }

    const cerrarRechazoItem = () => {
        if (rechazarItem.isPending) return
        setRechazandoItem(null)
        setMotivoItem('')
        setErrorRechazoItem(null)
    }

    const confirmarRechazoItem = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        const motivo = motivoItem.trim()
        if (!rechazandoItem || !motivo || rechazarItem.isPending) return
        setErrorRechazoItem(null)
        rechazarItem.mutate({ id: rechazandoItem.id, motivo })
    }

    const puedeRechazarItem = Boolean(
        abierta &&
        (abierta.estado === 'POR APROBAR' || abierta.estado === 'REVISADO') &&
        (puede(P.REVISAR_LEGALIZACION) || puede(P.APROBAR_LEGALIZACION))
    )
    const totalColumnasGastos = puedeRechazarItem ? 6 : 5

    const fotoUrl = (ruta: string) => `${API_ORIGIN}/${ruta.replace(/^\//, '')}`

    const botones = (l: Legalizacion) => {
        const ocupado = accion.isPending
        const b: React.ReactNode[] = []
        if (l.estado === 'POR APROBAR' && puede(P.REVISAR_LEGALIZACION))
            b.push(<Button key="rev" disabled={ocupado} onClick={() => accion.mutate({ id: l.id, a: 'revisar' })}><Check className="mr-1.5 h-4 w-4" />Dar visto bueno</Button>)
        if (l.estado === 'REVISADO' && puede(P.APROBAR_LEGALIZACION))
            b.push(<Button key="apr" disabled={ocupado} onClick={() => accion.mutate({ id: l.id, a: 'aprobar' })}><ThumbsUp className="mr-1.5 h-4 w-4" />{l.total_gastos === 0 ? 'Aprobar y reintegrar el dinero' : 'Aprobar y enviar a SIESA'}</Button>)
        if (l.estado === 'APROBADO' && (puede(P.ENVIAR_CONTABILIDAD) || puede(P.APROBAR_LEGALIZACION)))
            b.push(<Button key="env" disabled={ocupado} onClick={() => accion.mutate({ id: l.id, a: 'enviar-contabilidad' })}><Send className="mr-1.5 h-4 w-4" />{l.total_gastos === 0 ? 'Enviar el reintegro a SIESA' : 'Enviar a SIESA'}</Button>)
        if ((l.estado === 'POR APROBAR' || l.estado === 'REVISADO') && (puede(P.REVISAR_LEGALIZACION) || puede(P.APROBAR_LEGALIZACION))) {
            b.push(
                <Button key="rec" variant="outline" disabled={ocupado} onClick={() => {
                    const motivo = window.prompt('Motivo del rechazo (opcional)') // eslint-disable-line no-alert
                    if (motivo !== null) accion.mutate({ id: l.id, a: 'rechazar', motivo: motivo || undefined })
                }}><X className="mr-1.5 h-4 w-4" />Rechazar</Button>
            )
        }
        return b
    }

    return (
        <div className="space-y-4 p-4">
            <BuscadorPlaca />
            <div className="flex flex-wrap items-center gap-2">
                <Pestanas
                    value={filtro}
                    onChange={(v) => { setEligioFiltro(true); setFiltro(v) }}
                    items={FILTROS.map(([id, etiqueta]) => ({ id, etiqueta, contador: conteo[id] ?? 0 }))}
                />
                <Button variant="ghost" size="sm" className="ml-auto" onClick={() => lista.refetch()} disabled={lista.isFetching}>
                    <RefreshCw className={cn('mr-1.5 h-3.5 w-3.5', lista.isFetching && 'animate-spin')} />Actualizar
                </Button>
            </div>

            <div className="nu-card overflow-hidden">
                <table className="w-full text-xs">
                    <thead>
                        <tr className="border-b border-border bg-muted">
                            {['Egreso', 'Conductor', 'Placa', 'Dispersado', 'Gastos', 'Estado', 'PLC SIESA', ''].map((h, i) => (
                                <th key={h || i} className={cn('whitespace-nowrap px-4 py-3 text-[10px] nu-th', ['Dispersado', 'Gastos'].includes(h) ? 'text-right' : 'text-left')}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {lista.isLoading ? (
                            <tr><td colSpan={8} className="py-14 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" /></td></tr>
                        ) : lista.isError ? (
                            <tr><td colSpan={8} className="py-14 text-center text-sm text-red-600"><AlertCircle className="mr-1 inline h-4 w-4" />No se pudieron cargar las legalizaciones</td></tr>
                        ) : visibles.length === 0 ? (
                            <tr><td colSpan={8} className="py-14 text-center text-xs font-bold uppercase tracking-widest text-muted-foreground">Sin legalizaciones en este estado</td></tr>
                        ) : (
                            visibles.map((l, i) => (
                                <tr key={l.id} onClick={() => setAbierta(l)} className="cursor-pointer border-b border-border/40 transition-colors last:border-0 hover:bg-muted/30">
                                    <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-primary">{l.numero_anticipo ?? `#${l.anticipo_id}`}</td>
                                    <td className="px-4 py-3 font-medium text-foreground">{l.conductor}</td>
                                    <td className="whitespace-nowrap px-4 py-3 font-mono">{l.placa ?? '—'}</td>
                                    <td className="px-4 py-3 text-right font-mono">{formatters.currency(l.valor)}</td>
                                    <td className="px-4 py-3 text-right font-mono">
                                        {gastosPorLegalizacion[i].data ? (
                                            <>
                                                {formatters.currency(gastosPorLegalizacion[i].data!.reduce(
                                                    (total, g) => total + (g.estado_revision === 'ANULADO' || g.estado_revision === 'RECHAZADO' ? 0 : g.valor), 0
                                                ))}
                                                <span className="ml-1 text-[10px] text-muted-foreground">({gastosPorLegalizacion[i].data!.filter((g) => g.estado_revision !== 'ANULADO').length})</span>
                                            </>
                                        ) : gastosPorLegalizacion[i].isPending ? '…' : '—'}
                                    </td>
                                    <td className="px-4 py-3"><span className={cn('rounded-full px-2.5 py-1 text-[10px] font-bold', COLOR[l.estado])}>{ETIQUETA[l.estado] ?? l.estado}</span></td>
                                    <td className="whitespace-nowrap px-4 py-3 font-mono font-bold">{l.plc_legalizacion ?? '—'}</td>
                                    <td className="px-4 py-3 text-right text-muted-foreground"><ExternalLink className="h-3.5 w-3.5" /></td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <Modal
                isOpen={!!abierta}
                onClose={() => setAbierta(null)}
                title={abierta ? `Legalización ${abierta.numero_anticipo ?? ''} · ${abierta.conductor}` : ''}
                subtitle={abierta ? `${abierta.placa ?? 'Sin placa'} · dispersado ${formatters.currency(abierta.valor)}` : ''}
                className="max-w-4xl"
            >
                {abierta && (
                    <div className="space-y-4">
                        {abierta.estado === 'APROBADO' && (
                            <div className="flex items-start gap-2 rounded-lg bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>Está aprobada pero todavía no se creó el PLC en SIESA. Usa «Enviar a SIESA». Si falla, revisa que la placa tenga cuenta contable y que el conductor tenga tercero.</span>
                            </div>
                        )}
                        {!abierta.cuenta_contable && (
                            <div className="flex items-start gap-2 rounded-lg bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-400">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>La placa {abierta.placa ?? ''} no tiene cuenta contable configurada en la interfaz contable de vehículos; sin eso no se puede enviar a SIESA.</span>
                            </div>
                        )}
                        <div className="overflow-hidden rounded-lg border border-border">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="bg-muted">
                                        <th className="px-3 py-2 text-left nu-th">Concepto</th>
                                        <th className="px-3 py-2 text-left nu-th">Fecha</th>
                                        <th className="px-3 py-2 text-right nu-th">Valor</th>
                                        <th className="px-3 py-2 text-center nu-th">Soporte</th>
                                        <th className="px-3 py-2 text-left nu-th">Estado</th>
                                        {puedeRechazarItem && <th className="px-3 py-2 text-right nu-th">Acción</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {gastos.isLoading ? (
                                        <tr><td colSpan={totalColumnasGastos} className="py-8 text-center"><Loader2 className="mx-auto h-4 w-4 animate-spin" /></td></tr>
                                    ) : gastosVisibles.length === 0 ? (
                                        <tr><td colSpan={totalColumnasGastos} className="py-8 text-center text-muted-foreground">No hay gastos para revisar</td></tr>
                                    ) : (
                                        gastosVisibles.map((g) => {
                                            const esRechazado = g.estado_revision === 'RECHAZADO'
                                            return (
                                                <tr key={g.id} className={cn('border-t border-border/40', esRechazado && 'bg-red-500/[0.04]')}>
                                                    <td className="px-3 py-2">{g.concepto || '—'}</td>
                                                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{formatters.dateOnly(g.created_at)}</td>
                                                    <td className="px-3 py-2 text-right font-mono">{formatters.currency(g.valor)}</td>
                                                    <td className="px-3 py-2 text-center">
                                                        {g.ruta_foto ? (
                                                            <button type="button" onClick={() => setFoto(fotoUrl(g.ruta_foto!))} className="text-primary hover:underline">
                                                                <ImagenIcono className="inline h-4 w-4" />
                                                            </button>
                                                        ) : g.es_fijo ? (
                                                            <span className="detail-badge detail-badge--info">Fijo</span>
                                                        ) : (
                                                            '—'
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        {esRechazado ? (
                                                            <div className="space-y-1">
                                                                <span className="inline-block rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-400">
                                                                    Rechazado
                                                                </span>
                                                                {g.motivo_rechazo && (
                                                                    <p className="text-[11px] leading-snug text-red-700/90 dark:text-red-400/90">
                                                                        {g.motivo_rechazo}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="inline-block rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                                                Sin observaciones
                                                            </span>
                                                        )}
                                                    </td>
                                                    {puedeRechazarItem && (
                                                        <td className="whitespace-nowrap px-3 py-2 text-right">
                                                            {!esRechazado ? (
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    disabled={accion.isPending || rechazarItem.isPending}
                                                                    className="h-7 px-2.5 text-[11px] text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                                    onClick={() => abrirRechazoItem(g)}
                                                                >
                                                                    <X className="mr-1 h-3 w-3" />Rechazar ítem
                                                                </Button>
                                                            ) : (
                                                                <span className="text-[11px] text-muted-foreground">—</span>
                                                            )}
                                                        </td>
                                                    )}
                                                </tr>
                                            )
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
                                <span>Total gastos: <b className="font-mono text-foreground">{gastos.data ? formatters.currency(totalGastosAbierta) : '—'}</b></span>
                                <span>Saldo: <b className={cn('font-mono', abierta.valor - totalGastosAbierta < 0 ? 'text-red-600' : 'text-foreground')}>{gastos.data ? formatters.currency(abierta.valor - totalGastosAbierta) : '—'}</b></span>
                                {abierta.plc_traslado && <span><FileText className="mr-1 inline h-3.5 w-3.5" />Traslado {abierta.plc_traslado}</span>}
                                {abierta.plc_legalizacion && <span><FileText className="mr-1 inline h-3.5 w-3.5" />PLC {abierta.plc_legalizacion}</span>}
                            </div>
                            <div className="flex flex-wrap gap-2">{botones(abierta)}</div>
                        </div>
                    </div>
                )}
            </Modal>

            <Modal isOpen={!!rechazandoItem} onClose={cerrarRechazoItem} title="Rechazar ítem" className="max-w-md">
                {rechazandoItem && (
                    <form onSubmit={confirmarRechazoItem} className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            {rechazandoItem.concepto || 'Sin concepto'} · <b className="font-mono text-foreground">{formatters.currency(rechazandoItem.valor)}</b>
                        </p>
                        <div className="space-y-1.5">
                            <label htmlFor="motivo-rechazo-item" className="text-sm font-medium">Motivo del rechazo</label>
                            <textarea
                                id="motivo-rechazo-item"
                                required
                                value={motivoItem}
                                onChange={(event) => setMotivoItem(event.target.value)}
                                placeholder="Describe qué debe corregir el conductor en este gasto..."
                                rows={3}
                                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            />
                        </div>
                        {errorRechazoItem && <p role="alert" className="text-sm text-destructive">{errorRechazoItem}</p>}
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={cerrarRechazoItem} disabled={rechazarItem.isPending}>
                                Cancelar
                            </Button>
                            <Button type="submit" variant="destructive" disabled={rechazarItem.isPending || !motivoItem.trim()}>
                                {rechazarItem.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Rechazar ítem
                            </Button>
                        </div>
                    </form>
                )}
            </Modal>

            <Modal isOpen={!!foto} onClose={() => setFoto(null)} title="Soporte del gasto" className="max-w-3xl">
                {foto && <img src={foto} alt="Soporte" className="mx-auto max-h-[70vh] rounded-lg object-contain" />}
            </Modal>
        </div>
    )
}
