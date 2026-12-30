import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Loader2, Printer, RefreshCw, Undo2 } from 'lucide-react'
import { anticiposOperativosApi } from '@/api/anticiposOperativos'
import { Button } from '@/components/ui/button'
import { BotonExcelDatos } from '@/components/ui/boton-excel'
import { descargarExcel } from '@/utils/exportarExcel'
import { FechaInput } from '@/components/ui/fecha-input'
import { Select } from '@/components/ui/select'
import type { CuadreEgreso } from '@/api/types'
import { aviso } from '@/store/avisosStore'
import { cn } from '@/lib/utils'
import { formatters } from '@/utils/formatters'

const Tarjeta = ({ titulo, valor, nota, tono }: { titulo: string; valor: string; nota?: string; tono?: 'ok' | 'alerta' }) => (
    <div className="nu-card p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{titulo}</p>
        <p className={cn('mt-1 font-mono text-xl font-bold', tono === 'alerta' && 'text-red-600', tono === 'ok' && 'text-green-600')}>{valor}</p>
        {nota && <p className="mt-1 text-xs text-muted-foreground">{nota}</p>}
    </div>
)

const Cargando = () => (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Consultando SIESA…
    </div>
)

/** Devoluciones: sobrantes que SIESA ya registró como devueltos y cuánto de eso se puede volver a dispersar. */
export const DevolucionesTab = () => {
    const q = useQuery({ queryKey: ['anticipos-operativos', 'dispersion', 'devoluciones'], queryFn: anticiposOperativosApi.devolucionesEgreso })
    const [abiertos, setAbiertos] = useState<Set<string>>(new Set())
    const alternar = (ant: string) => setAbiertos((prev) => { const n = new Set(prev); if (n.has(ant)) n.delete(ant); else n.add(ant); return n })
    if (q.isLoading) return <Cargando />
    if (q.error || !q.data) {
        return (
            <div className="nu-card flex items-center justify-between gap-3 p-4 text-sm">
                <span className="flex items-center gap-2 text-red-600"><AlertTriangle className="h-4 w-4" /> No se pudo consultar las reintegros en SIESA.</span>
                <Button size="sm" variant="outline" onClick={() => q.refetch()}>Reintentar</Button>
            </div>
        )
    }
    const d = q.data
    return (
        <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                    Dinero que los conductores reintegraron al terminar de legalizar (PLC vigentes en SIESA). «Por usar» es lo que todavía puedes volver a dispersar desde la pestaña Dispersión → Reintegrados.
                </p>
                <Button size="sm" variant="outline" onClick={() => q.refetch()} disabled={q.isFetching}>
                    <RefreshCw className={cn('mr-1.5 h-3.5 w-3.5', q.isFetching && 'animate-spin')} /> Actualizar
                </Button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Tarjeta titulo="Total reintegrado" valor={formatters.currency(d.total_devuelto)} nota="Suma de todos los PLC de sobrante" />
                <Tarjeta titulo="Por usar" valor={formatters.currency(d.total_por_usar)} tono={d.total_por_usar > 0 ? 'ok' : undefined} nota="Disponible para dispersar otra vez" />
                <Tarjeta titulo="Ya reutilizado" valor={formatters.currency(Math.max(0, d.total_devuelto - d.total_por_usar))} nota="Reintegrado que ya se dispersó de nuevo" />
            </div>

            <section className="nu-card overflow-hidden">
                <header className="flex items-center gap-2 border-b px-4 py-3 text-sm font-semibold"><Undo2 className="h-4 w-4 text-primary" /> Reintegros por anticipo</header>
                {d.resumen.length === 0 && <p className="px-4 py-10 text-center text-xs text-muted-foreground">Todavía no hay reintegros.</p>}
                <ul className="divide-y">
                    {d.resumen.map((r) => {
                        const filas = d.filas.filter((f) => String(f.numero_anticipo).trim() === r.numero_anticipo)
                        const abierto = abiertos.has(r.numero_anticipo)
                        const reutilizado = Math.max(0, r.devuelto - r.por_usar)
                        return (
                            <li key={r.numero_anticipo}>
                                <button type="button" onClick={() => alternar(r.numero_anticipo)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/30">
                                    {abierto ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                                    <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700">{r.numero_anticipo}</span>
                                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.solicitante ?? '—'}</span>
                                    <span className="hidden text-xs text-muted-foreground sm:block">{filas.length} {filas.length === 1 ? 'reintegro' : 'reintegros'}</span>
                                    <span className="w-32 text-right">
                                        <span className="block font-mono text-sm font-bold">{formatters.currency(r.devuelto)}</span>
                                        <span className="block text-[10px] uppercase text-muted-foreground">reintegrado</span>
                                    </span>
                                    <span className="w-32 text-right">
                                        <span className={cn('block font-mono text-sm font-bold', r.por_usar > 0 ? 'text-emerald-600' : 'text-muted-foreground')}>{formatters.currency(r.por_usar)}</span>
                                        <span className="block text-[10px] uppercase text-muted-foreground">por usar</span>
                                    </span>
                                </button>
                                {abierto && (
                                    <div className="border-t bg-muted/20 px-4 py-4 sm:px-12">
                                        <p className="mb-3 text-sm">
                                            De <strong>{r.numero_anticipo}</strong> se han reintegrado <strong>{formatters.currency(r.devuelto)}</strong> a {r.solicitante ?? 'quien lo solicitó'}
                                            {reutilizado > 0 ? <>; de eso ya se volvió a repartir <strong>{formatters.currency(reutilizado)}</strong></> : null}
                                            {r.por_usar > 0 ? <> y quedan <strong className="text-emerald-600">{formatters.currency(r.por_usar)}</strong> para repartir otra vez.</> : <> y no queda nada por usar.</>}
                                        </p>
                                        <table className="w-full text-sm">
                                            <thead className="text-[11px] uppercase text-muted-foreground">
                                                <tr><th className="py-1.5 text-left">Fecha</th><th className="py-1.5 text-left">Documento SIESA</th><th className="py-1.5 text-left">Lo reintegró el conductor</th><th className="py-1.5 text-right">Valor</th></tr>
                                            </thead>
                                            <tbody className="divide-y divide-border/60">
                                                {filas.map((f, i) => (
                                                    <tr key={`${f.documento}-${i}`}>
                                                        <td className="py-2">{formatters.dateTime(f.fecha)}</td>
                                                        <td className="py-2 font-medium">{f.documento}</td>
                                                        <td className="py-2 text-sm font-medium">{f.conductor ?? <span className="text-xs font-normal text-muted-foreground">{f.notas}</span>}</td>
                                                        <td className="py-2 text-right font-mono">{formatters.currency(f.valor)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </li>
                        )
                    })}
                </ul>
            </section>
        </div>
    )
}

const sumarDias = (iso: string, n: number) => {
    const d = new Date(`${iso}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + n)
    return d.toISOString().slice(0, 10)
}
const hoyLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
/** Lunes y sábado de la semana que contiene `iso`. */
const semanaDeIso = (iso: string) => {
    const lunes = sumarDias(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7))
    return { desde: lunes, hasta: sumarDias(lunes, 5) }
}
const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })
const rangoTexto = (desde: string, hasta: string) => {
    const f = (v: string) => new Date(`${v}T00:00:00Z`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    return `${f(desde)} – ${f(hasta)}`
}

const SEGMENTOS = [
    { clave: 'mano', color: 'bg-emerald-500', texto: 'En su mano', ayuda: 'Efectivo que debe tener hoy' },
    { clave: 'legalizado', color: 'bg-sky-500', texto: 'Gastos aprobados', ayuda: 'Ya tienen soporte' },
    { clave: 'conductores', color: 'bg-amber-400', texto: 'Por aprobar', ayuda: 'Repartido, aún sin aprobar' },
] as const

/** Barra que reparte lo entregado en tres partes: en mano, ya legalizado y en manos de conductores. */
const BarraReparto = ({ mano, legalizado, conductores }: { mano: number; legalizado: number; conductores: number }) => {
    const valores = { mano: Math.max(0, mano), legalizado: Math.max(0, legalizado), conductores: Math.max(0, conductores) }
    const total = valores.mano + valores.legalizado + valores.conductores
    return (
        <div className="space-y-2">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                {total > 0 && SEGMENTOS.map((sg) => <div key={sg.clave} className={cn('h-full transition-all', sg.color)} style={{ width: `${(valores[sg.clave] / total) * 100}%` }} />)}
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                {SEGMENTOS.map((sg) => (
                    <div key={sg.clave} className="flex items-start gap-2">
                        <span className={cn('mt-1 h-2.5 w-2.5 shrink-0 rounded-full', sg.color)} />
                        <div className="leading-tight">
                            <p className="font-mono text-sm font-bold">{formatters.currency(valores[sg.clave])}</p>
                            <p className="text-[11px] text-muted-foreground">{sg.texto} · {sg.ayuda}</p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

const sumar = (filas: CuadreEgreso[], campo: 'entregado' | 'devuelto' | 'dispersado' | 'en_conductores' | 'en_mano' | 'legalizado' | 'pendiente_confirmar' | 'saldo_siesa') =>
    filas.reduce((n, f) => n + (f[campo] ?? 0), 0)

const Sincronia = ({ mantenimiento = 0, ...props }: { diferencia: number | null; pendiente?: number; sinExplicar?: number | null; sinTercero?: boolean; mantenimiento?: number }) => (
    <span className="inline-flex flex-col items-end gap-0.5">
        <SincroniaEstado {...props} />
        {mantenimiento > 0 && <span className="text-[10px] text-muted-foreground">incluye {formatters.currency(mantenimiento)} de mantenimiento (no va a SIESA)</span>}
    </span>
)

const SincroniaEstado = ({ diferencia, pendiente = 0, sinExplicar, sinTercero }: { diferencia: number | null; pendiente?: number; sinExplicar?: number | null; sinTercero?: boolean }) => {
    const base = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold'
    if (sinTercero) return <span className={`${base} bg-amber-100 text-amber-800`}><AlertTriangle className="h-3 w-3" /> Sin tercero SIESA</span>
    if (diferencia == null) return <span className="text-[11px] text-muted-foreground">—</span>
    if (Math.abs(diferencia) < 1) return <span className={`${base} bg-emerald-100 text-emerald-700`}><CheckCircle2 className="h-3 w-3" /> Cuadra con SIESA</span>
    const resto = sinExplicar ?? diferencia
    // Toda la diferencia es plata que los conductores aún no aceptan: se muestra en la columna «Pendiente en conductores», aquí cuadra.
    if (Math.abs(resto) < 1 && pendiente > 0) return <span className={`${base} bg-emerald-100 text-emerald-700`}><CheckCircle2 className="h-3 w-3" /> Cuadra con SIESA</span>
    return <span className={`${base} bg-red-100 text-red-700`}><AlertTriangle className="h-3 w-3" /> Difiere {formatters.currency(resto)}</span>
}

const Glosario = () => (
    <details className="nu-card group p-4 text-sm">
        <summary className="cursor-pointer select-none font-semibold">¿Qué significa cada cosa?</summary>
        <dl className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2.5 text-xs text-muted-foreground md:grid-cols-2">
            <div><dt className="font-semibold text-foreground">Entregado</dt><dd>Plata que tesorería le desembolsó a esta persona en el rango de fechas.</dd></div>
            <div><dt className="font-semibold text-foreground">Repartido</dt><dd>Lo que ya pasó a conductores desde ese egreso. Puede ser mayor que lo entregado: la plata que un conductor reintegra se vuelve a repartir (Entregado + Reintegrado = Para repartir).</dd></div>
            <div><dt className="font-semibold text-foreground">Legalizado</dt><dd>Gastos que los conductores ya soportaron con facturas y fotos.</dd></div>
            <div><dt className="font-semibold text-foreground">Reintegrado</dt><dd>Sobrante que un conductor regresó al terminar de legalizar. Vuelve a quien solicitó el egreso.</dd></div>
            <div><dt className="font-semibold text-foreground">En conductores sin legalizar</dt><dd>Plata repartida que los conductores todavía tienen: ni la han legalizado ni la han reintegrado.</dd></div>
            <div><dt className="font-semibold text-foreground">Pendiente en conductores</dt><dd>Parte de lo repartido que el conductor todavía no acepta en la app. SIESA la registra cuando la aceptan; mientras tanto SYE ya la descontó y por eso no se ve en la columna SIESA.</dd></div>
            <div><dt className="font-semibold text-foreground">En su mano</dt><dd>Entregado + reintegrado − repartido. Es el efectivo que esa persona debe tener para el arqueo.</dd></div>
            <div><dt className="font-semibold text-foreground">SIESA y «Cuadra»</dt><dd>Saldo de ese mismo egreso en la cuenta 13300513 Anticipos Camiones. Si coincide con «En su mano», SYE y SIESA están sincronizados; si no, la diferencia indica qué revisar.</dd></div>
        </dl>
    </details>
)

/** Cuadre de caja de anticipos: una tarjeta por persona y una fila por egreso (ANT), con el saldo SYE comparado contra SIESA. */
export const CajaTab = () => {
    const [{ desde, hasta }, setRango] = useState(() => semanaDeIso(hoyLocal()))
    const [filtro, setFiltro] = useState('')
    const [imprimiendo, setImprimiendo] = useState<number | null>(null)
    const q = useQuery({
        queryKey: ['anticipos-operativos', 'dispersion', 'cuadre-caja', desde, hasta, filtro],
        queryFn: () => anticiposOperativosApi.cuadreCaja(desde, hasta, filtro ? Number(filtro) : undefined),
    })
    const esAdmin = !!q.data?.es_admin
    const personas = useQuery({ queryKey: ['anticipos-operativos', 'dispersion', 'cuadre-personas'], queryFn: anticiposOperativosApi.cuadrePersonas, staleTime: 5 * 60 * 1000, enabled: esAdmin })
    const semana = semanaDeIso(hoyLocal())
    const esEstaSemana = desde === semana.desde && hasta === semana.hasta

    const mover = (dias: number) => { const d = sumarDias(desde, dias); setRango({ desde: d, hasta: sumarDias(d, 5) }) }
    // Excel del gasto por placa: el mismo rango y persona del cuadre semanal. Hojas: resumen por placa, por concepto y mantenimiento.
    const exportarPorPlaca = async (usuarioId: number, nombre: string) => {
        if (desde > hasta) { aviso.error('La fecha final debe ser igual o posterior a la inicial'); return }
        const d = await anticiposOperativosApi.gastosPorPlaca(desde, hasta, usuarioId)
        const totales = d.porPlaca.reduce((n, x) => ({ dispersado: n.dispersado + x.dispersado, gastos: n.gastos + x.gastos, saldo: n.saldo + x.saldo }), { dispersado: 0, gastos: 0, saldo: 0 })
        await descargarExcel(`gasto-por-placa_${nombre.replace(/\s+/g, '-')}_${d.desde}_${d.hasta}`, [
            {
                nombre: 'Gasto por placa',
                columnas: [
                    { titulo: 'Placa', clave: 'placa', ancho: 16 }, { titulo: 'Anticipos', clave: 'anticipos', ancho: 22 }, { titulo: 'Dispersiones', clave: 'dispersiones', ancho: 13 },
                    { titulo: 'Dispersado', clave: 'dispersado', dinero: true }, { titulo: 'Gastos', clave: 'gastos', dinero: true }, { titulo: 'Saldo', clave: 'saldo', dinero: true },
                ],
                filas: d.porPlaca.map((x) => ({ ...x })),
                totales: { placa: 'Total', ...totales },
            },
            {
                nombre: 'Por concepto',
                columnas: [
                    { titulo: 'Placa', clave: 'placa', ancho: 16 }, { titulo: 'Concepto', clave: 'concepto', ancho: 30 }, { titulo: 'Gastos', clave: 'gastos', ancho: 10 }, { titulo: 'Valor', clave: 'valor', dinero: true },
                ],
                filas: d.porConcepto.map((x) => ({ ...x })),
                totales: { placa: 'Total', valor: d.porConcepto.reduce((n, x) => n + x.valor, 0) },
            },
            {
                nombre: 'Mantenimiento',
                columnas: [{ titulo: 'Placa', clave: 'placa', ancho: 20 }, { titulo: 'Gastos', clave: 'gastos', ancho: 10 }, { titulo: 'Valor', clave: 'valor', dinero: true }],
                filas: d.mantenimiento.map((x) => ({ ...x })),
                totales: { placa: 'Total', valor: d.mantenimiento.reduce((n, x) => n + x.valor, 0) },
            },
        ])
    }
    const imprimir = async (usuarioId: number) => {
        if (desde > hasta) return aviso.error('La fecha final debe ser igual o posterior a la inicial')
        setImprimiendo(usuarioId)
        try {
            const url = URL.createObjectURL(await anticiposOperativosApi.cuadreSemanalPdf(desde, hasta, usuarioId))
            window.open(url, '_blank', 'noopener')
            setTimeout(() => URL.revokeObjectURL(url), 60_000)
        } catch {
            aviso.error('No se pudo generar el PDF del cuadre')
        } finally {
            setImprimiendo(null)
        }
    }

    return (
        <section className="space-y-5">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h2 className="text-lg font-bold leading-tight">Caja de anticipos</h2>
                    <p className="text-xs text-muted-foreground">Cuánto efectivo debe haber, dónde está y si SYE coincide con SIESA.</p>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => mover(-7)} aria-label="Semana anterior"><ChevronLeft className="h-4 w-4" /></Button>
                    <label className="flex flex-col gap-1 text-[11px] font-semibold text-muted-foreground">Desde<FechaInput value={desde} onChange={(v) => setRango((r) => ({ ...r, desde: v }))} /></label>
                    <label className="flex flex-col gap-1 text-[11px] font-semibold text-muted-foreground">Hasta<FechaInput value={hasta} onChange={(v) => setRango((r) => ({ ...r, hasta: v }))} /></label>
                    <Button size="sm" variant="outline" onClick={() => mover(7)} aria-label="Semana siguiente"><ChevronRight className="h-4 w-4" /></Button>
                    <Button size="sm" variant={esEstaSemana ? 'secondary' : 'outline'} onClick={() => setRango(semana)}>Esta semana</Button>
                    {esAdmin && (
                        <label className="flex min-w-44 flex-col gap-1 text-[11px] font-semibold text-muted-foreground">Personal
                            <Select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
                                <option value="">Todas las personas</option>
                                {(personas.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                            </Select>
                        </label>
                    )}
                    <Button size="sm" variant="outline" onClick={() => q.refetch()} disabled={q.isFetching} aria-label="Actualizar"><RefreshCw className={cn('h-3.5 w-3.5', q.isFetching && 'animate-spin')} /></Button>
                </div>
            </header>

            {q.isLoading && <Cargando />}
            {q.error && (
                <div className="nu-card flex items-center justify-between gap-3 p-4 text-sm">
                    <span className="flex items-center gap-2 text-red-600"><AlertTriangle className="h-4 w-4" /> No se pudo calcular el cuadre.</span>
                    <Button size="sm" variant="outline" onClick={() => q.refetch()}>Reintentar</Button>
                </div>
            )}
            {q.data && !q.data.siesa_confirmado && (
                <p className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800"><AlertTriangle className="h-4 w-4 shrink-0" /> SIESA no respondió: lo reintegrado y la comparación con SIESA pueden estar incompletos.</p>
            )}

            {q.data && q.data.personas.length === 0 && (
                <div className="nu-card px-4 py-12 text-center text-sm text-muted-foreground">No hay desembolsos ni efectivo pendiente entre el {rangoTexto(desde, hasta)}.</div>
            )}

            {q.data?.personas.map((p) => {
                const r = p.resumen
                const c = r.cierre ?? { entregado: r.entregado, aprobado: r.legalizado, por_aprobar: r.en_conductores, saldo_caja: r.en_mano_semana }
                const deLaSemana = p.egresos.filter((e) => e.en_semana)
                const conDiferencia = p.egresos.filter((e) => e.sin_explicar != null && Math.abs(e.sin_explicar) >= 1)
                const porConfirmar = p.egresos.filter((e) => e.pendiente_confirmar > 0 && e.diferencia != null && Math.abs(e.diferencia) >= 1)
                return (
                    <article key={p.usuario_id ?? p.nombre} className="nu-card overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/30 px-5 py-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{p.nombre.charAt(0).toUpperCase()}</span>
                                <div className="leading-tight">
                                    <p className="font-semibold">{p.nombre}</p>
                                    <p className="text-[11px] text-muted-foreground">{p.tercero ? `Tercero SIESA${p.tercero.nit ? ` · NIT ${p.tercero.nit}` : ' vinculado'}` : 'Sin tercero SIESA vinculado'} · {p.egresos.length} {p.egresos.length === 1 ? 'egreso' : 'egresos'}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Sincronia diferencia={r.diferencia} pendiente={r.pendiente_confirmar} sinExplicar={r.sin_explicar} sinTercero={!p.tercero} mantenimiento={r.mantenimiento} />
                                {p.usuario_id != null && (
                                    <BotonExcelDatos exportar={() => exportarPorPlaca(p.usuario_id as number, p.nombre)} etiqueta="Gasto por placa (Excel)" titulo="Dispersado, gastos y saldo por placa, por concepto y de mantenimiento, del rango elegido" />
                                )}
                                {p.usuario_id != null && (
                                    <Button size="sm" onClick={() => void imprimir(p.usuario_id as number)} disabled={imprimiendo === p.usuario_id}>
                                        {imprimiendo === p.usuario_id ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Printer className="mr-1.5 h-4 w-4" />} Cuadre semanal PDF
                                    </Button>
                                )}
                            </div>
                        </div>

                        <div className="grid gap-6 px-5 py-5 lg:grid-cols-[minmax(0,260px)_1fr]">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Debe tener en efectivo</p>
                                <p className="mt-1 font-mono text-3xl font-bold tracking-tight">{formatters.currency(c.saldo_caja)}</p>
                                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                    Solo esta semana, igual al PDF: le entregaron <strong className="text-foreground">{formatters.currency(c.entregado)}</strong>, tiene <strong className="text-foreground">{formatters.currency(c.aprobado)}</strong> en gastos aprobados y <strong className="text-foreground">{formatters.currency(c.por_aprobar)}</strong> por aprobar.
                                </p>
                                {r.arrastre > 0 && (
                                    <p className="mt-2 text-xs leading-relaxed text-amber-700">
                                        Aparte, sin sumar: <strong>{formatters.currency(r.arrastre)}</strong> de semanas anteriores.
                                    </p>
                                )}
                            </div>
                            <BarraReparto mano={c.saldo_caja} legalizado={c.aprobado} conductores={c.por_aprobar} />
                        </div>

                        <div className="overflow-x-auto border-t">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                                    <tr>
                                        <th className="px-5 py-2 text-left">Egreso</th>
                                        <th className="px-3 py-2 text-right" title="Lo que se desembolsó para este ANT.">Entregado</th>
                                        <th className="px-3 py-2 text-right" title="Sobrante que regresó de conductores; vuelve a quedar disponible para repartir.">Reintegrado</th>
                                        <th className="px-3 py-2 text-right" title="Lo que se dispersó a conductores. Puede ser mayor que lo entregado porque incluye la plata reintegrada que se volvió a repartir (hasta Entregado + Reintegrado).">Repartido*</th>
                                        <th className="px-3 py-2 text-right" title="De lo repartido, lo que los conductores ya gastaron y soportaron.">Legalizado</th>
                                        <th className="px-3 py-2 text-right" title="Repartido que los conductores todavía tienen: ni lo han legalizado ni lo han reintegrado.">En conductores sin legalizar</th>
                                        <th className="border-l px-3 py-2 text-right" title="El efectivo que debe quedar en caja.">En su mano</th>
                                        <th className="px-3 py-2 text-right" title="Parte de lo repartido que el conductor aún no acepta en la app. SIESA la registra cuando la acepta.">Pendiente en conductores</th>
                                        <th className="px-3 py-2 text-right" title="Saldo de este ANT en la cuenta 13300513 de SIESA.">SIESA</th>
                                        <th className="px-5 py-2 text-right">Estado</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {p.egresos.map((e) => (
                                        <tr key={e.numero_anticipo} className="hover:bg-muted/20">
                                            <td className="px-5 py-3">
                                                <div className="flex items-center gap-2">
                                                    <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700">{e.numero_anticipo}</span>
                                                    {!e.en_semana && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">Semana anterior</span>}
                                                </div>
                                                <p className="mt-0.5 max-w-64 truncate text-[11px] text-muted-foreground">{fechaCorta(e.fecha)}{e.motivo ? ` · ${e.motivo}` : ''}</p>
                                            </td>
                                            <td className="px-3 py-3 text-right font-mono">{formatters.currency(e.entregado)}</td>
                                            <td className="px-3 py-3 text-right font-mono">{e.devuelto > 0 ? formatters.currency(e.devuelto) : '—'}</td>
                                            <td className="px-3 py-3 text-right font-mono">{formatters.currency(e.dispersado)}</td>
                                            <td className="px-3 py-3 text-right font-mono">{formatters.currency(e.legalizado)}</td>
                                            <td className="px-3 py-3 text-right font-mono">{formatters.currency(e.en_conductores)}</td>
                                            <td className="border-l px-3 py-3 text-right font-mono font-bold">{formatters.currency(e.en_mano)}</td>
                                            <td className={cn('px-3 py-3 text-right font-mono', e.pendiente_confirmar > 0 ? 'font-semibold text-amber-700' : 'text-muted-foreground')}>{e.pendiente_confirmar > 0 ? formatters.currency(e.pendiente_confirmar) : '—'}</td>
                                            <td className="px-3 py-3 text-right font-mono text-muted-foreground">{e.saldo_siesa == null ? '—' : formatters.currency(e.saldo_siesa)}</td>
                                            <td className="px-5 py-3 text-right"><Sincronia diferencia={e.diferencia} pendiente={e.pendiente_confirmar} sinExplicar={e.sin_explicar} sinTercero={!p.tercero} mantenimiento={e.mantenimiento} /></td>
                                        </tr>
                                    ))}
                                </tbody>
                                {deLaSemana.length > 1 && (
                                    <tfoot className="border-t-2 bg-muted/40 font-bold">
                                        <tr>
                                            <td className="px-5 py-3 text-xs uppercase tracking-wide text-muted-foreground">Total de la semana</td>
                                            <td className="px-3 py-3 text-right font-mono">{formatters.currency(sumar(deLaSemana, 'entregado'))}</td>
                                            <td className="px-3 py-3 text-right font-mono">{formatters.currency(sumar(deLaSemana, 'devuelto'))}</td>
                                            <td className="px-3 py-3 text-right font-mono">{formatters.currency(sumar(deLaSemana, 'dispersado'))}</td>
                                            <td className="px-3 py-3 text-right font-mono">{formatters.currency(sumar(deLaSemana, 'legalizado'))}</td>
                                            <td className="px-3 py-3 text-right font-mono">{formatters.currency(sumar(deLaSemana, 'en_conductores'))}</td>
                                            <td className="border-l px-3 py-3 text-right font-mono">{formatters.currency(sumar(deLaSemana, 'en_mano'))}</td>
                                            <td className="px-3 py-3 text-right font-mono text-amber-700">{formatters.currency(sumar(deLaSemana, 'pendiente_confirmar'))}</td>
                                            <td className="px-3 py-3 text-right font-mono">{p.tercero ? formatters.currency(sumar(deLaSemana, 'saldo_siesa')) : '—'}</td>
                                            <td />
                                        </tr>
                                    </tfoot>
                                )}
                            </table>
                        </div>
                        <p className="border-t px-5 py-2.5 text-xs text-muted-foreground">
                            <b>Dos cuentas:</b> Entregado = Legalizado + En conductores sin legalizar + En su mano. Y para comparar con SIESA: En su mano + Pendiente en conductores = SIESA. <b>*Repartido</b> puede ser mayor que Entregado: incluye la plata reintegrada que se volvió a repartir (Entregado + Reintegrado es lo máximo que se puede repartir).
                        </p>
                        {p.tercero && (
                            <p className={cn('border-t px-5 py-2.5 text-xs', conDiferencia.length ? 'bg-red-50/60 text-red-700' : porConfirmar.length ? 'bg-amber-50/70 text-amber-800' : 'bg-emerald-50/60 text-emerald-700')}>
                                {conDiferencia.length
                                    ? `${conDiferencia.length} ${conDiferencia.length === 1 ? 'egreso difiere' : 'egresos difieren'} de SIESA (${conDiferencia.map((e) => e.numero_anticipo).join(', ')}). Revisa los movimientos de ${conDiferencia.length === 1 ? 'ese ANT' : 'esos ANT'} en la cuenta 13300513.`
                                    : porConfirmar.length
                                        ? `SYE y SIESA coinciden. ${formatters.currency(porConfirmar.reduce((n, e) => n + e.pendiente_confirmar, 0))} están pendientes en conductores que aún no aceptan el recibido en la app; SIESA los registra cuando lo hagan.`
                                        : 'SYE y SIESA coinciden en todos los egresos de esta persona.'}
                            </p>
                        )}
                    </article>
                )
            })}

            {q.data && <Glosario />}
        </section>
    )
}
