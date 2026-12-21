import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, Loader2, Search } from 'lucide-react'
import { anticiposOperativosApi } from '@/api/anticiposOperativos'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { formatters } from '@/utils/formatters'

// Buscador por placa: qué hay (y qué está pendiente) de un vehículo en todos los anticipos, sin abrir anticipo por anticipo.

const ETIQUETA: Record<string, string> = {
    PENDIENTE: 'Sin confirmar', RECIBIDO: 'Recibido', 'POR APROBAR': 'Registrado', REVISADO: 'En legalización', APROBADO: 'Autorizado',
    ENVIADO_CONTABILIDAD: 'Saldado / cerrado', LEGALIZADO: 'Legalizado', RECHAZADO: 'Rechazado',
}
const COLOR: Record<string, string> = {
    PENDIENTE: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
    RECIBIDO: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
    'POR APROBAR': 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    REVISADO: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
    APROBADO: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    ENVIADO_CONTABILIDAD: 'bg-primary/10 text-primary',
    LEGALIZADO: 'bg-primary/10 text-primary',
    RECHAZADO: 'bg-red-500/10 text-red-700 dark:text-red-400',
}

export const BuscadorPlaca = () => {
    const [texto, setTexto] = useState('')
    const [placa, setPlaca] = useState('')
    const [soloPendientes, setSoloPendientes] = useState(true)

    // Espera a que termine de escribir para no consultar en cada tecla.
    useEffect(() => {
        const t = setTimeout(() => setPlaca(texto.trim()), 400)
        return () => clearTimeout(t)
    }, [texto])

    const habilitada = placa.replace(/[^A-Za-z0-9]/g, '').length >= 2
    const q = useQuery({
        queryKey: ['anticipos-operativos', 'legalizaciones', 'por-placa', placa.toUpperCase()],
        queryFn: () => anticiposOperativosApi.legalizacionesPorPlaca(placa),
        enabled: habilitada,
        staleTime: 15 * 1000,
    })

    const filas = useMemo(() => (q.data ?? []).filter((f) => !soloPendientes || f.pendiente), [q.data, soloPendientes])
    const pendientes = useMemo(() => (q.data ?? []).filter((f) => f.pendiente), [q.data])
    const porLegalizar = pendientes.reduce((n, f) => n + Math.max(f.saldo, 0), 0)

    return (
        <section className="nu-card space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={texto}
                        onChange={(e) => setTexto(e.target.value.toUpperCase())}
                        placeholder="Buscar por placa (ej. WGW423)"
                        className="pl-9 font-mono uppercase"
                        aria-label="Buscar por placa"
                    />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <input type="checkbox" checked={soloPendientes} onChange={(e) => setSoloPendientes(e.target.checked)} />
                    Solo lo pendiente
                </label>
                {habilitada && q.data && (
                    <span className="ml-auto text-xs text-muted-foreground">
                        {pendientes.length} pendiente{pendientes.length === 1 ? '' : 's'} de {q.data.length} · por legalizar{' '}
                        <strong className="font-mono text-foreground">{formatters.currency(porLegalizar)}</strong>
                    </span>
                )}
            </div>

            {!habilitada ? (
                <p className="text-xs text-muted-foreground">Escribe la placa para ver en qué anticipos tiene algo pendiente, aunque la entrega haya quedado repartida en dos.</p>
            ) : q.isLoading ? (
                <div className="py-6 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : q.isError ? (
                <p className="flex items-center gap-1 text-xs text-red-600"><AlertCircle className="h-4 w-4" /> No se pudo buscar la placa</p>
            ) : filas.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                    {soloPendientes && (q.data?.length ?? 0) > 0 ? 'No hay nada pendiente para esa placa. Quita «Solo lo pendiente» para ver todo.' : 'No hay dispersiones con esa placa.'}
                </p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-border bg-muted">
                                {['Egreso', 'Placa', 'Conductor', 'Dispersado', 'Gastos', 'Saldo', 'Estado'].map((h) => (
                                    <th key={h} className={cn('whitespace-nowrap px-4 py-2.5 text-[10px] nu-th', ['Dispersado', 'Gastos', 'Saldo'].includes(h) ? 'text-right' : 'text-left')}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {filas.map((f) => (
                                <tr key={f.id} className="border-b border-border/40 last:border-0">
                                    <td className="whitespace-nowrap px-4 py-2.5 font-mono font-bold text-primary">{f.numero_anticipo ?? `#${f.anticipo_id}`}</td>
                                    <td className="whitespace-nowrap px-4 py-2.5 font-mono">{f.placa ?? '—'}</td>
                                    <td className="px-4 py-2.5 font-medium text-foreground">{f.conductor ?? '—'}</td>
                                    <td className="px-4 py-2.5 text-right font-mono">{formatters.currency(f.valor)}</td>
                                    <td className="px-4 py-2.5 text-right font-mono">{formatters.currency(f.total_gastos)}</td>
                                    <td className="px-4 py-2.5 text-right font-mono">{formatters.currency(f.saldo)}</td>
                                    <td className="px-4 py-2.5">
                                        <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold', COLOR[f.estado] ?? 'bg-muted text-muted-foreground')}>
                                            {f.por_confirmar ? 'Sin confirmar' : ETIQUETA[f.estado] ?? f.estado}
                                        </span>
                                        {f.n_gastos_rechazados > 0 && <span className="ml-1.5 text-[10px] text-red-600">{f.n_gastos_rechazados} gasto(s) rechazado(s)</span>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}
