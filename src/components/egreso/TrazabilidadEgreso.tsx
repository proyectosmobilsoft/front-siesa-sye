import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, ChevronRight, FileText, Image as ImagenIcono, Loader2, User } from 'lucide-react'
import { anticiposOperativosApi } from '@/api/anticiposOperativos'
import { API_ORIGIN } from '@/config/api'
import { Modal } from '@/components/ui/modal'
import { cn } from '@/lib/utils'
import { formatters } from '@/utils/formatters'

// Acordeón "¿en qué se gastó?": lo desembolsado (PCE) → a quién se le dispersó → en qué lo gastó cada uno.
// Solo lectura; pensado para tesorería (Heidy), que desembolsa pero no dispersa ni legaliza.

const ESTADO: Record<string, [string, string]> = {
    PENDIENTE: ['Sin legalizar', 'bg-muted text-muted-foreground'],
    'POR APROBAR': ['Por revisar', 'bg-amber-500/10 text-amber-700 dark:text-amber-400'],
    REVISADO: ['Por aprobar', 'bg-sky-500/10 text-sky-700 dark:text-sky-400'],
    APROBADO: ['Aprobada', 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'],
    ENVIADO_CONTABILIDAD: ['En SIESA', 'bg-primary/10 text-primary'],
    RECHAZADO: ['Rechazada', 'bg-red-500/10 text-red-700 dark:text-red-400'],
}

const fotoUrl = (ruta: string) => `${API_ORIGIN}/${ruta.replace(/^\//, '')}`

export const TrazabilidadEgreso = ({ solicitudId, valorDesembolsado }: { solicitudId: number; valorDesembolsado: number }) => {
    const [abiertas, setAbiertas] = useState<Set<number>>(new Set())
    const [foto, setFoto] = useState<string | null>(null)
    const q = useQuery({
        queryKey: ['anticipos-operativos', 'trazabilidad', solicitudId],
        queryFn: () => anticiposOperativosApi.trazabilidadEgreso(solicitudId),
        staleTime: 30 * 1000,
    })

    const alternar = (id: number) =>
        setAbiertas((prev) => {
            const s = new Set(prev)
            if (s.has(id)) s.delete(id)
            else s.add(id)
            return s
        })

    if (q.isLoading) return <div className="py-6 text-center"><Loader2 className="mx-auto h-4 w-4 animate-spin text-muted-foreground" /></div>
    if (q.isError) return <p className="py-4 text-center text-xs text-red-600"><AlertCircle className="mr-1 inline h-4 w-4" />No se pudo consultar en qué se gastó</p>

    const filas = (q.data ?? []).map((d) => {
        const gastos = d.gastos.filter((g) => g.estado_revision !== 'ANULADO')
        const total_gastos = gastos.reduce((total, g) => total + (g.estado_revision === 'RECHAZADO' ? 0 : g.valor), 0)
        return { ...d, gastos, total_gastos, saldo: d.valor - total_gastos }
    })
    const dispersado = filas.reduce((s, d) => s + d.valor, 0)
    const gastado = filas.reduce((s, d) => s + d.total_gastos, 0)
    const sinDispersar = valorDesembolsado - dispersado

    return (
        <div className="space-y-3">
            {/* Resumen en una frase */}
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
                <span>Desembolsado <b className="font-mono text-foreground">{formatters.currency(valorDesembolsado)}</b></span>
                <span>Repartido a {filas.length} {filas.length === 1 ? 'persona' : 'personas'} <b className="font-mono text-foreground">{formatters.currency(dispersado)}</b></span>
                <span>Gastado <b className="font-mono text-foreground">{formatters.currency(gastado)}</b></span>
                {sinDispersar > 0 && <span>Sin repartir <b className="font-mono text-amber-600">{formatters.currency(sinDispersar)}</b></span>}
            </div>

            {filas.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
                    Todavía no se ha repartido este egreso entre conductores.
                </p>
            ) : (
                <div className="divide-y divide-border/50 overflow-hidden rounded-lg border border-border bg-card">
                    {filas.map((d) => {
                        const abierta = abiertas.has(d.id)
                        const [etiqueta, color] = ESTADO[d.estado?.toUpperCase()] ?? [d.estado, 'bg-muted text-muted-foreground']
                        return (
                            <div key={d.id}>
                                <button
                                    type="button"
                                    onClick={() => alternar(d.id)}
                                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-xs transition-colors hover:bg-muted/30"
                                >
                                    <ChevronRight className={cn('h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform', abierta && 'rotate-90')} />
                                    <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate font-medium text-foreground">{d.conductor}</span>
                                        <span className="text-[10px] text-muted-foreground">
                                            {d.placa ?? 'Sin placa'} · {d.gastos.length} {d.gastos.length === 1 ? 'gasto' : 'gastos'}
                                            {d.plc_legalizacion && <> · PLC {d.plc_legalizacion}</>}
                                        </span>
                                    </span>
                                    <span className="text-right">
                                        <span className="block font-mono text-foreground">recibió {formatters.currency(d.valor)}</span>
                                        <span className="block font-mono text-[10px] text-muted-foreground">gastó {formatters.currency(d.total_gastos)}</span>
                                    </span>
                                    <span className={cn('w-24 shrink-0 rounded-full px-2 py-0.5 text-center text-[10px] font-bold', color)}>{etiqueta}</span>
                                </button>

                                {abierta && (
                                    <div className="bg-muted/20 px-3 pb-3 pl-10">
                                        {d.gastos.length === 0 ? (
                                            <p className="py-3 text-xs text-muted-foreground">Aún no ha registrado gastos.</p>
                                        ) : (
                                            <table data-sin-filtros className="w-full text-xs">
                                                <thead>
                                                    <tr className="text-[10px] text-muted-foreground">
                                                        <th className="py-1.5 text-left font-semibold">Concepto</th>
                                                        <th className="py-1.5 text-left font-semibold">Fecha</th>
                                                        <th className="py-1.5 text-right font-semibold">Valor</th>
                                                        <th className="py-1.5 text-center font-semibold">Soporte</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {d.gastos.map((g) => (
                                                        <tr key={g.id} className="border-t border-border/40">
                                                            <td className="py-1.5">{g.concepto || '—'}</td>
                                                            <td className="whitespace-nowrap py-1.5 text-muted-foreground">{formatters.dateOnly(g.created_at)}</td>
                                                            <td className="py-1.5 text-right font-mono">{formatters.currency(g.valor)}</td>
                                                            <td className="py-1.5 text-center">
                                                                {g.ruta_foto ? (
                                                                    <button type="button" onClick={() => setFoto(fotoUrl(g.ruta_foto!))} className="text-primary hover:underline" title="Ver foto">
                                                                        <ImagenIcono className="inline h-4 w-4" />
                                                                    </button>
                                                                ) : g.es_fijo ? (
                                                                    <span className="detail-badge detail-badge--info">Fijo</span>
                                                                ) : (
                                                                    '—'
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                        <div className="mt-2 flex flex-wrap gap-x-4 text-[11px] text-muted-foreground">
                                            <span>
                                                {d.saldo >= 0 ? 'Le sobró' : 'Gastó de más'}{' '}
                                                <b className={cn('font-mono', d.saldo < 0 ? 'text-red-600' : 'text-foreground')}>{formatters.currency(Math.abs(d.saldo))}</b>
                                            </span>
                                            {d.plc_traslado && <span><FileText className="mr-1 inline h-3 w-3" />Traslado {d.plc_traslado}</span>}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}

            <Modal isOpen={!!foto} onClose={() => setFoto(null)} title="Soporte del gasto" className="max-w-3xl">
                {foto && <img src={foto} alt="Soporte" className="mx-auto max-h-[70vh] rounded-lg object-contain" />}
            </Modal>
        </div>
    )
}
