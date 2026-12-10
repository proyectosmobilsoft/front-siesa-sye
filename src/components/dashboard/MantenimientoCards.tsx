import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { useDashboardAnticipos, useGastosVehiculos, useOpcionesVehiculos, useRendimiento } from '@/hooks/useMantenimiento'

const dinero = (n: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n)
const entero = (n: number) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(n)
const decimal = (n: number) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(n)
const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

function Barras({ filas, color = 'bg-primary' }: { filas: { nombre: string; valor: number }[]; color?: string }) {
    const max = Math.max(1, ...filas.map(f => f.valor))
    return <div className="mt-4 space-y-1.5" aria-label="Desglose de valores">
        {filas.map(f => <div key={f.nombre} className="flex items-center gap-2 text-xs"><span className="w-11 shrink-0 truncate text-muted-foreground">{f.nombre}</span><div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, f.valor / max * 100)}%` }} /></div><span className="w-14 shrink-0 text-right tabular-nums">{entero(f.valor)}</span></div>)}
    </div>
}

function Estado({ cargando, error, vacio, children }: { cargando: boolean; error: boolean; vacio?: boolean; children: ReactNode }) {
    if (cargando) return <p className="mt-3 text-sm text-muted-foreground">Cargando…</p>
    if (error) return <p className="mt-3 text-sm text-destructive">No se pudieron cargar los datos.</p>
    if (vacio) return <p className="mt-3 text-sm text-muted-foreground">Sin datos para este período.</p>
    return <>{children}</>
}

export function MantenimientoCards() {
    const hoy = useMemo(() => new Date().toLocaleDateString('sv-SE'), [])
    const anioActual = Number(hoy.slice(0, 4))
    const opciones = useOpcionesVehiculos()
    const anio = opciones.data?.anios[0] ?? anioActual
    const gastos = useGastosVehiculos(anio)
    const rendimiento = useRendimiento({ desde: '2000-01-01', hasta: hoy })
    const anticipos = useDashboardAnticipos({ desde: `${anioActual}-01-01`, hasta: hoy })
    const g = gastos.data
    const r = rendimiento.data
    const a = anticipos.data
    const vehiculos = (r?.vehiculos ?? []).filter(v => v.rendimiento !== null && v.km > 0).sort((x, y) => (y.rendimiento ?? 0) - (x.rendimiento ?? 0)).slice(0, 6)
    return <>
        <article className="nu-card p-4"><h3 className="font-semibold">Gasto de mantenimiento {anio}</h3><p className="text-xs text-muted-foreground">Insumos de las órdenes, mes a mes</p>
            <Estado cargando={opciones.isLoading || gastos.isLoading} error={opciones.isError || gastos.isError} vacio={g?.lineas === 0}>
                {g && <><p className="mt-3 text-2xl font-semibold tabular-nums">{dinero(g.totalCosto)}</p><p className="text-xs text-muted-foreground">{entero(g.lineas)} líneas de insumo</p><Barras filas={g.meses.filter(m => m.costo > 0).map(m => ({ nombre: meses[m.mes - 1], valor: m.costo }))} /></>}
            </Estado>
        </article>
        <article className="nu-card p-4"><h3 className="font-semibold">Rendimiento</h3><p className="text-xs text-muted-foreground">Kilómetros por galón, por vehículo</p>
            <Estado cargando={rendimiento.isLoading} error={rendimiento.isError} vacio={vehiculos.length === 0}>
                {r && <><p className="mt-3 text-2xl font-semibold tabular-nums">{r.totales.rendimiento === null ? '—' : `${decimal(r.totales.rendimiento)} km/gal`}</p><p className="text-xs text-muted-foreground">{entero(r.totales.km)} km · {entero(r.totales.galones)} gal</p><Barras filas={vehiculos.map(v => ({ nombre: v.placa, valor: v.rendimiento ?? 0 }))} color="bg-emerald-600" /></>}
            </Estado>
        </article>
        <article className="nu-card p-4"><h3 className="font-semibold">Anticipos {anioActual}</h3><p className="text-xs text-muted-foreground">Estado de los anticipos y gasto aprobado</p>
            <Estado cargando={anticipos.isLoading} error={anticipos.isError}>
                {a && <><p className="mt-3 text-2xl font-semibold tabular-nums">{dinero(a.totalConceptos)}</p><p className="text-xs text-muted-foreground">Gasto aprobado</p><div className="mt-4 grid grid-cols-2 gap-2 text-xs"><span>En viaje <b>{entero(a.estados.enViaje)}</b></span><span>Por aprobar <b>{entero(a.estados.porAprobar)}</b></span><span>Con novedades <b>{entero(a.estados.conNovedades)}</b></span><span>Aprobados <b>{entero(a.estados.aprobado)}</b></span><span>No aprobados <b>{entero(a.estados.noAprobado)}</b></span></div></>}
            </Estado>
        </article>
    </>
}
