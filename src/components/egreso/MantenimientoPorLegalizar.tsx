import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, ChevronRight, Loader2, Plus, Trash2, Wrench } from 'lucide-react'
import { anticiposOperativosApi } from '@/api/anticiposOperativos'
import type { MantenimientoPendiente } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { aviso } from '@/store/avisosStore'
import { formatters } from '@/utils/formatters'

// Anticipos de mantenimiento ya dispersados: quien tenga permiso (no solo el empleado) carga los gastos y los legaliza.
// Es control interno de SYE: no genera PLC ni ningún documento en SIESA.

interface GastoFila {
    componenteId: string
    subcomponenteId: string
    terceroId: string
    vehiculoId: string
    valor: string
    detalle: string
    observacion: string
}
const gastoVacio = (): GastoFila => ({ componenteId: '', subcomponenteId: '', terceroId: '', vehiculoId: '', valor: '', detalle: '', observacion: '' })
const soloDigitos = (v: string) => v.replace(/\D/g, '')

const Campo = ({ etiqueta, opcional, children }: { etiqueta: string; opcional?: boolean; children: React.ReactNode }) => (
    <label className="flex min-w-0 flex-col gap-1.5">
        <span className="text-xs font-semibold text-foreground">
            {etiqueta} {opcional && <span className="font-normal text-muted-foreground">opcional</span>}
        </span>
        {children}
    </label>
)

const mensajeError = (e: unknown, defecto: string) =>
    (e as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message || (e as Error)?.message || defecto

export const MantenimientoPorLegalizar = () => {
    const queryClient = useQueryClient()
    const lista = useQuery({
        queryKey: ['anticipos-operativos', 'dispersion', 'mantenimiento'],
        queryFn: anticiposOperativosApi.mantenimientoPendientes,
        staleTime: 15 * 1000,
    })
    const catalogos = useQuery({
        queryKey: ['anticipos-operativos', 'dispersion', 'catalogos'],
        queryFn: anticiposOperativosApi.dispersionCatalogos,
        staleTime: 5 * 60 * 1000,
    })
    const cat = catalogos.data

    const [abierta, setAbierta] = useState<number | null>(null)
    const [borrador, setBorrador] = useState<GastoFila>(gastoVacio)
    const [error, setError] = useState<string | null>(null)
    const [trabajando, setTrabajando] = useState(false)

    const nombre = (arr: { id: number; nombre: string }[] | undefined, id: number | null) => arr?.find((x) => x.id === id)?.nombre ?? (id != null ? `#${id}` : '—')
    const placa = (id: number | null) => cat?.vehiculos.find((v) => v.id === id)?.placa ?? (id != null ? `#${id}` : '—')

    const refrescar = () => queryClient.invalidateQueries({ queryKey: ['anticipos-operativos', 'dispersion'] })
    const alternar = (id: number) => {
        setAbierta((a) => (a === id ? null : id))
        setBorrador(gastoVacio())
        setError(null)
    }

    const agregar = async (d: MantenimientoPendiente) => {
        const valor = Number(borrador.valor)
        if (!borrador.componenteId) return setError('Elija el componente')
        if (!borrador.terceroId) return setError('Elija el proveedor')
        if (!borrador.vehiculoId) return setError('Elija el vehículo')
        if (!(valor > 0)) return setError('El valor debe ser mayor a 0')
        if (d.total_gastos + valor > d.valor) return setError(`Los gastos superan lo entregado (${formatters.currency(d.valor)})`)
        setError(null)
        setTrabajando(true)
        try {
            await anticiposOperativosApi.agregarGastosMantenimiento(d.id, [{
                componente_id: Number(borrador.componenteId),
                subcomponente_id: borrador.subcomponenteId ? Number(borrador.subcomponenteId) : null,
                tercero_id: Number(borrador.terceroId),
                maquinaria_cod: Number(borrador.vehiculoId),
                valor,
                detalle: borrador.detalle.trim() || null,
                observacion: borrador.observacion.trim() || null,
            }])
            setBorrador(gastoVacio())
            await refrescar()
        } catch (e) {
            setError(mensajeError(e, 'No se pudo agregar el gasto'))
        } finally {
            setTrabajando(false)
        }
    }

    const quitar = async (gastoId: number) => {
        setError(null)
        setTrabajando(true)
        try {
            await anticiposOperativosApi.quitarGastoMantenimiento(gastoId)
            await refrescar()
        } catch (e) {
            setError(mensajeError(e, 'No se pudo quitar el gasto'))
        } finally {
            setTrabajando(false)
        }
    }

    const legalizar = async (d: MantenimientoPendiente) => {
        setError(null)
        setTrabajando(true)
        try {
            const r = await anticiposOperativosApi.legalizarMantenimiento(d.id)
            aviso.exito(`Legalizado: gastos ${formatters.currency(r.total_gastos)}${r.saldo > 0 ? ` · saldo ${formatters.currency(r.saldo)}` : ''}`)
            setAbierta(null)
            await refrescar()
        } catch (e) {
            setError(mensajeError(e, 'No se pudo legalizar'))
        } finally {
            setTrabajando(false)
        }
    }

    const filas = lista.data ?? []

    return (
        <section className="nu-card overflow-hidden lg:col-span-12">
            <div className="flex items-center gap-2 border-b px-4 py-3.5">
                <Wrench className="h-4 w-4 text-primary" />
                <div>
                    <h2 className="text-sm font-bold text-foreground">Mantenimiento por legalizar ({filas.length})</h2>
                    <p className="text-xs text-muted-foreground">Cargue los gastos de cada anticipo y legalícelo. Es control interno: no se envía nada a SIESA.</p>
                </div>
            </div>
            {lista.isLoading ? (
                <p className="px-4 py-10 text-center text-xs text-muted-foreground">Cargando…</p>
            ) : filas.length === 0 ? (
                <p className="px-4 py-10 text-center text-xs text-muted-foreground">No hay anticipos de mantenimiento por legalizar.</p>
            ) : (
                <div className="divide-y divide-border/50">
                    {filas.map((d) => {
                        const abiertoFila = abierta === d.id
                        const saldo = d.valor - d.total_gastos
                        return (
                            <div key={d.id}>
                                <button
                                    type="button"
                                    onClick={() => alternar(d.id)}
                                    className={cn('flex w-full items-center gap-3 px-4 py-3 text-left text-xs transition-colors hover:bg-muted/30', abiertoFila && 'bg-primary/5')}
                                    aria-expanded={abiertoFila}
                                >
                                    <ChevronRight className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', abiertoFila && 'rotate-90')} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block font-semibold text-foreground">{d.empleado ?? `Usuario ${d.usuario_id}`}</span>
                                        <span className="block text-[11px] text-muted-foreground">{d.numero_anticipo} · dispersión {d.id}</span>
                                    </span>
                                    <span className="text-right">
                                        <span className="block font-mono font-semibold text-foreground">{formatters.currency(d.valor)}</span>
                                        <span className="block font-mono text-[10px] text-muted-foreground">
                                            gastos {formatters.currency(d.total_gastos)} · saldo {formatters.currency(saldo)}
                                        </span>
                                    </span>
                                </button>
                                {abiertoFila && (
                                    <div className="space-y-3 bg-muted/10 px-4 py-3 pl-11">
                                        {d.gastos.length === 0 ? (
                                            <p className="text-xs text-muted-foreground">Todavía no tiene gastos.</p>
                                        ) : (
                                            <ul className="divide-y divide-border/50 rounded-xl bg-background/60">
                                                {d.gastos.map((g) => (
                                                    <li key={g.id} className="flex items-center gap-3 px-3 py-2 text-xs">
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block font-semibold text-foreground">
                                                                {nombre(cat?.componentes, g.componente_id)}
                                                                {g.subcomponente_id ? ` · ${nombre(cat?.subcomponentes, g.subcomponente_id)}` : ''}
                                                            </span>
                                                            <span className="block truncate text-[11px] text-muted-foreground">
                                                                {placa(g.maquinaria_cod)} · {nombre(cat?.proveedores, g.tercero_id)}
                                                                {g.detalle ? ` · ${g.detalle}` : ''}
                                                            </span>
                                                        </span>
                                                        <span className="font-mono font-semibold text-foreground">{formatters.currency(g.valor)}</span>
                                                        <button
                                                            type="button"
                                                            className="detail-icon-btn detail-icon-btn--danger"
                                                            title="Quitar gasto"
                                                            disabled={trabajando}
                                                            onClick={() => void quitar(g.id)}
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}

                                        <div className="space-y-3 rounded-xl bg-muted/40 p-3">
                                            <strong className="text-xs text-foreground">Nuevo gasto</strong>
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                <Campo etiqueta="Componente">
                                                    <Select value={borrador.componenteId} onChange={(e) => setBorrador({ ...borrador, componenteId: e.target.value, subcomponenteId: '' })}>
                                                        <option value="">Selecciona…</option>
                                                        {(cat?.componentes ?? []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                                                    </Select>
                                                </Campo>
                                                <Campo etiqueta="Subcomponente" opcional>
                                                    <Select value={borrador.subcomponenteId} onChange={(e) => setBorrador({ ...borrador, subcomponenteId: e.target.value })}>
                                                        <option value="">{borrador.componenteId ? 'Selecciona…' : 'Elige el componente'}</option>
                                                        {(cat?.subcomponentes ?? []).filter((x) => String(x.componente_id) === borrador.componenteId).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                                                    </Select>
                                                </Campo>
                                                <Campo etiqueta="Proveedor">
                                                    <Combobox
                                                        options={(cat?.proveedores ?? []).map((p) => ({ value: String(p.id), label: p.nombre }))}
                                                        value={borrador.terceroId}
                                                        onChange={(v) => setBorrador({ ...borrador, terceroId: v })}
                                                        placeholder="Selecciona…"
                                                        searchPlaceholder="Buscar proveedor…"
                                                        emptyText="Sin proveedores coincidentes"
                                                    />
                                                </Campo>
                                                <Campo etiqueta="Vehículo">
                                                    <Select value={borrador.vehiculoId} onChange={(e) => setBorrador({ ...borrador, vehiculoId: e.target.value })}>
                                                        <option value="">Selecciona…</option>
                                                        {(cat?.vehiculos ?? []).map((v) => <option key={v.id} value={v.id}>{v.placa}</option>)}
                                                    </Select>
                                                </Campo>
                                                <Campo etiqueta="Valor">
                                                    <Input
                                                        inputMode="numeric"
                                                        className="font-mono tabular-nums"
                                                        value={borrador.valor ? Number(borrador.valor).toLocaleString('es-CO') : ''}
                                                        onChange={(e) => setBorrador({ ...borrador, valor: soloDigitos(e.target.value) })}
                                                        placeholder="$ 0"
                                                    />
                                                </Campo>
                                                <Campo etiqueta="Detalle" opcional>
                                                    <Input value={borrador.detalle} maxLength={250} onChange={(e) => setBorrador({ ...borrador, detalle: e.target.value })} />
                                                </Campo>
                                                <Campo etiqueta="Observación" opcional>
                                                    <Input value={borrador.observacion} maxLength={250} onChange={(e) => setBorrador({ ...borrador, observacion: e.target.value })} />
                                                </Campo>
                                            </div>
                                            <Button type="button" variant="soft" size="sm" className="gap-1" disabled={trabajando} onClick={() => void agregar(d)}>
                                                {trabajando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Agregar gasto
                                            </Button>
                                        </div>

                                        {error && (
                                            <p role="alert" className="modal-alert-error flex items-center gap-2">
                                                <AlertCircle className="h-4 w-4 shrink-0" /> {error}
                                            </p>
                                        )}

                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs text-muted-foreground">
                                                Gastos <strong className="font-mono text-foreground">{formatters.currency(d.total_gastos)}</strong> de{' '}
                                                <strong className="font-mono text-foreground">{formatters.currency(d.valor)}</strong>
                                            </span>
                                            <Button type="button" className="nu-btn nu-btn-primary gap-2" disabled={trabajando || d.gastos.length === 0} onClick={() => void legalizar(d)}>
                                                {trabajando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Legalizar
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}
        </section>
    )
}
