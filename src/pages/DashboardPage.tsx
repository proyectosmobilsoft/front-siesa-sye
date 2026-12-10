import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { StatsCards } from '@/components/dashboard/StatsCards'
import { MantenimientoCards } from '@/components/dashboard/MantenimientoCards'
import { VendorsChart } from '@/components/dashboard/VendorsChart'
import { OrdersStatusBreakdown } from '@/components/dashboard/OrdersStatusBreakdown'
import { RecentOrdersTable } from '@/components/dashboard/RecentOrdersTable'
import { DashboardReciboCajaPage } from '@/pages/DashboardReciboCajaPage'
import { MiDiaPage } from '@/pages/MiDiaPage'
import { DetalleProvider } from '@/components/tablero/detalle/DetalleContext'
import { PERMISOS } from '@/config/permisos'
import { useAuthStore } from '@/store/authStore'
import { useResumenAlertas } from '@/hooks/useMantenimiento'
import { Link } from 'react-router-dom'

const ResumenPedidos = () => (
    <DetalleProvider>
    <div className="space-y-6">
        <StatsCards />

        <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
                <VendorsChart />
            </div>
            <OrdersStatusBreakdown />
        </div>

        <RecentOrdersTable />
    </div>
    </DetalleProvider>
)

const ResumenMantenimiento = () => {
    const [abierto, setAbierto] = useState(true)
    const alertas = useResumenAlertas()
    return <section className="mx-auto max-w-[1600px] px-4 pb-8 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-card p-5 ring-1 ring-border/80 sm:p-6">
            <button type="button" onClick={() => setAbierto(v => !v)} aria-expanded={abierto} className="flex w-full items-center justify-between gap-2 text-left">
                <div><h2 className="text-[15px] font-semibold text-foreground">Mantenimiento</h2><p className="mt-0.5 text-[12.5px] text-muted-foreground">Alertas y resumen de la flota</p></div>
                <ChevronDown className={`size-5 text-muted-foreground transition-transform ${abierto ? 'rotate-180' : ''}`} />
            </button>
            {abierto && <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Link to="/mantenimiento/alertas" className="nu-card p-4"><h3 className="font-semibold">Alertas</h3>{alertas.isLoading ? <p className="text-sm text-muted-foreground">Cargando…</p> : alertas.isError ? <p className="text-sm text-destructive">No se pudieron cargar las alertas.</p> : <><p className="mt-2 text-2xl font-semibold">{(alertas.data?.estados.sinRevision ?? 0) + (alertas.data?.estados.enRevision ?? 0)}</p><p className="text-xs text-muted-foreground">{alertas.data?.estados.sinRevision ?? 0} sin revisar · {alertas.data?.estados.enRevision ?? 0} en revisión</p><p className="mt-2 text-xs text-muted-foreground">Alta {alertas.data?.gravedad.alta ?? 0} · Media {alertas.data?.gravedad.media ?? 0} · Baja {alertas.data?.gravedad.baja ?? 0}</p></>}</Link>
                <MantenimientoCards />
            </div>}
        </div>
    </section>
}

export const DashboardPage = () => {
    const hasPermiso = useAuthStore((s) => s.hasPermiso)
    const [abierto, setAbierto] = useState(true)

    // Pedidos, ventas y vendedores es información gerencial: solo con VER_DASHBOARD (INC-000005).
    // "/" no lleva ProtectedRoute (es a donde redirige un permiso faltante), por eso se decide aquí.
    const verVentas = hasPermiso(PERMISOS.DASHBOARD)
    const verMantenimiento = hasPermiso(PERMISOS.MANTENIMIENTO)

    if (!verVentas) {
        return <div className="flex-1"><MiDiaPage />{verMantenimiento && <ResumenMantenimiento />}</div>
    }

    if (!hasPermiso(PERMISOS.RECIBO_CAJA)) {
        return (
            <div className="flex-1 p-6">
                <ResumenPedidos />
                {verMantenimiento && <ResumenMantenimiento />}
            </div>
        )
    }

    return (
        <div className="flex-1">
            <DashboardReciboCajaPage />

            <section className="mx-auto max-w-[1600px] px-4 pb-8 sm:px-6 lg:px-8">
                <div className="rounded-3xl bg-card p-5 ring-1 ring-border/80 sm:p-6">
                    <button
                        type="button"
                        onClick={() => setAbierto((v) => !v)}
                        aria-expanded={abierto}
                        className="flex w-full items-center justify-between gap-2 text-left"
                    >
                        <div>
                            <h2 className="text-[15px] font-semibold text-foreground">Pedidos, ventas y vendedores</h2>
                            <p className="mt-0.5 text-[12.5px] text-muted-foreground">Resumen operativo del día</p>
                        </div>
                        <ChevronDown className={`size-5 text-muted-foreground transition-transform ${abierto ? 'rotate-180' : ''}`} />
                    </button>
                    {abierto && (
                        <div className="mt-5">
                            <ResumenPedidos />
                        </div>
                    )}
                </div>
            </section>
            {verMantenimiento && <ResumenMantenimiento />}
        </div>
    )
}
