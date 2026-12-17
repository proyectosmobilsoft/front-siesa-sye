import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, type Location } from 'react-router-dom'
import { PestanasPanels } from '@/components/layout/PestanasPanels'
import { Sidebar } from '@/components/layout/Sidebar'
import { Header } from '@/components/layout/Header'
import { DashboardPage } from '@/pages/DashboardPage'
import { LoginPage } from '@/pages/LoginPage'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { PERMISOS } from '@/config/permisos'
import { RUTAS, RUTAS_ANTERIORES } from '@/config/navigation'
import { useUIStore } from '@/store/uiStore'
import { lazy, useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useAuthStore } from '@/store/authStore'
import { useInactivityTimeout } from '@/hooks/useInactivityTimeout'
import { useRegistrarUsoPestana } from '@/hooks/useRegistrarUsoPestana'
import { InactivityModal } from '@/components/ui/InactivityModal'
import { FiltrosTablas } from '@/components/ui/filtros-tablas'
import { Avisos } from '@/components/ui/avisos'
import { AlarmaTransferenciasProvider } from '@/components/transferencias/AlarmaTransferencias'

// Code-splitting por ruta: antes las ~20 páginas (con dependencias pesadas
// como exceljs, recharts, framer-motion) se importaban todas de forma
// eager en el módulo de App, así que CUALQUIER carga/recarga tenía que
// parsear y evaluar el bundle completo de la app antes de poder mostrar
// nada, aunque el usuario solo quisiera ver el Dashboard. Con React.lazy
// cada página solo se descarga/evalúa cuando se navega a su ruta.
const PersonalizadoPage = lazy(() => import('@/pages/PersonalizadoPage').then(m => ({ default: m.PersonalizadoPage })))
const ClientsPage = lazy(() => import('@/pages/ClientsPage').then(m => ({ default: m.ClientsPage })))
const CompaniesPage = lazy(() => import('@/pages/CompaniesPage').then(m => ({ default: m.CompaniesPage })))
const ProductsPage = lazy(() => import('@/pages/ProductsPage').then(m => ({ default: m.ProductsPage })))
const ReportsPage = lazy(() => import('@/pages/ReportsPage').then(m => ({ default: m.ReportsPage })))
const SalesSummaryPage = lazy(() => import('@/pages/SalesSummaryPage').then(m => ({ default: m.SalesSummaryPage })))
const VendorsPage = lazy(() => import('@/pages/VendorsPage').then(m => ({ default: m.VendorsPage })))
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then(m => ({ default: m.SettingsPage })))
const HelpPage = lazy(() => import('@/pages/HelpPage').then(m => ({ default: m.HelpPage })))
const GestionVentasPage = lazy(() => import('@/pages/GestionVentasPage').then(m => ({ default: m.GestionVentasPage })))
const AnalisisFinancieroPage = lazy(() => import('@/pages/AnalisisFinancieroPage').then(m => ({ default: m.AnalisisFinancieroPage })))
const PedidosPage = lazy(() => import('@/pages/PedidosPage').then(m => ({ default: m.PedidosPage })))
const SecuritySettingsPage = lazy(() => import('@/pages/SecuritySettingsPage').then(m => ({ default: m.SecuritySettingsPage })))
const MaestroRolesPage = lazy(() => import('@/pages/MaestroRolesPage').then(m => ({ default: m.MaestroRolesPage })))
const MaestroDescuentosFinancierosPage = lazy(() => import('@/pages/MaestroDescuentosFinancierosPage').then(m => ({ default: m.MaestroDescuentosFinancierosPage })))
const MaestroCajasPage = lazy(() => import('@/pages/MaestroCajasPage').then(m => ({ default: m.MaestroCajasPage })))
const AsignacionCobroPage = lazy(() => import('@/pages/AsignacionCobroPage').then(m => ({ default: m.AsignacionCobroPage })))
const MvpLogisticaPage = lazy(() => import('@/pages/MvpLogisticaPage').then(m => ({ default: m.MvpLogisticaPage })))
const UbicacionRcPage = lazy(() => import('@/pages/UbicacionRcPage').then(m => ({ default: m.UbicacionRcPage })))
const MaestroCuentasBancariasPage = lazy(() => import('@/pages/MaestroCuentasBancariasPage').then(m => ({ default: m.MaestroCuentasBancariasPage })))
const MaestroEgresoPage = lazy(() => import('@/pages/MaestroEgresoPage').then(m => ({ default: m.MaestroEgresoPage })))
const OrganizarMenuPage = lazy(() => import('@/pages/OrganizarMenuPage').then(m => ({ default: m.OrganizarMenuPage })))
const MaestroModulosPage = lazy(() => import('@/pages/MaestroModulosPage').then(m => ({ default: m.MaestroModulosPage })))
const EgresoPage = lazy(() => import('@/pages/EgresoPage').then(m => ({ default: m.EgresoPage })))
const FerregangaPage = lazy(() => import('@/pages/FerregangaPage'))
const ReciboCajaPage = lazy(() => import('@/pages/ReciboCajaPage').then(m => ({ default: m.ReciboCajaPage })))
const DashboardReciboCajaPage = lazy(() => import('@/pages/DashboardReciboCajaPage').then(m => ({ default: m.DashboardReciboCajaPage })))
const TesoreriaEntregaRecaudoPage = lazy(() => import('@/pages/TesoreriaEntregaRecaudoPage').then(m => ({ default: m.TesoreriaEntregaRecaudoPage })))
const PropuestaPage = lazy(() => import('@/pages/PropuestaPage').then(m => ({ default: m.PropuestaPage })))
const TrasladoFondosPage = lazy(() => import('@/pages/TrasladoFondosPage').then(m => ({ default: m.TrasladoFondosPage })))
const ParametrosReciboCajaPage = lazy(() => import('@/pages/ParametrosReciboCajaPage').then(m => ({ default: m.ParametrosReciboCajaPage })))
const ConfirmacionTransferenciasPage = lazy(() => import('@/pages/ConfirmacionTransferenciasPage').then(m => ({ default: m.ConfirmacionTransferenciasPage })))
const RcAnomalosPage = lazy(() => import('@/pages/RcAnomalosPage').then(m => ({ default: m.RcAnomalosPage })))
const MisTicketsPage = lazy(() => import('@/pages/MisTicketsPage'))
const TableroTicketsPage = lazy(() => import('@/pages/TableroTicketsPage'))
const NuevaOrdenPreventivaPage = lazy(() => import('@/pages/mantenimiento/PreventivoPages').then(m => ({ default: m.NuevaOrdenPreventivaPage })))
const ListadoPreventivoPage = lazy(() => import('@/pages/mantenimiento/PreventivoPages').then(m => ({ default: m.ListadoPreventivoPage })))
const ProgramacionPreventivaPage = lazy(() => import('@/pages/mantenimiento/PreventivoPages').then(m => ({ default: m.ProgramacionPreventivaPage })))
const NuevaOrdenCorrectivaPage = lazy(() => import('@/pages/mantenimiento/CorrectivoPages').then(m => ({ default: m.NuevaOrdenCorrectivaPage })))
const ListadoCorrectivoPage = lazy(() => import('@/pages/mantenimiento/CorrectivoPages').then(m => ({ default: m.ListadoCorrectivoPage })))
const AlertasPage = lazy(() => import('@/pages/mantenimiento/AlertasPage').then(m => ({ default: m.AlertasPage })))
const EquipoNuevoPage = lazy(() => import('@/pages/mantenimiento/maquinaria/MaestrosPages').then(m => ({ default: m.EquipoNuevoPage })))
const ListadoEquiposPage = lazy(() => import('@/pages/mantenimiento/maquinaria/MaestrosPages').then(m => ({ default: m.ListadoEquiposPage })))
const CategoriasPage = lazy(() => import('@/pages/mantenimiento/maquinaria/MaestrosPages').then(m => ({ default: m.CategoriasPage })))
const ComponentesPage = lazy(() => import('@/pages/mantenimiento/maquinaria/MaestrosPages').then(m => ({ default: m.ComponentesPage })))
const IngresarLecturaPage = lazy(() => import('@/pages/mantenimiento/maquinaria/LecturasPages').then(m => ({ default: m.IngresarLecturaPage })))
const LecturasPage = lazy(() => import('@/pages/mantenimiento/maquinaria/LecturasPages').then(m => ({ default: m.LecturasPage })))
const LecturaEquiposPage = lazy(() => import('@/pages/mantenimiento/maquinaria/LecturasPages').then(m => ({ default: m.LecturaEquiposPage })))
const MovimientosPage = lazy(() => import('@/pages/mantenimiento/maquinaria/ConsultasPages').then(m => ({ default: m.MovimientosPage })))
const HistoriaEquipoPage = lazy(() => import('@/pages/mantenimiento/maquinaria/ConsultasPages').then(m => ({ default: m.HistoriaEquipoPage })))
const HistorialTecnicoPage = lazy(() => import('@/pages/mantenimiento/maquinaria/ConsultasPages').then(m => ({ default: m.HistorialTecnicoPage })))
const HistorialRepuestosPage = lazy(() => import('@/pages/mantenimiento/maquinaria/ConsultasPages').then(m => ({ default: m.HistorialRepuestosPage })))
const DuplicarActividadesPage = lazy(() => import('@/pages/mantenimiento/maquinaria/ConsultasPages').then(m => ({ default: m.DuplicarActividadesPage })))

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 5 * 60 * 1000,
            retry: 3,
            refetchOnWindowFocus: false,
        },
    },
})

// Al cambiar de usuario (cerrar sesión o entrar con otro) se vacía el cache: con staleTime de 5 min, el usuario nuevo vería lo que el anterior ya había consultado.
let usuarioEnCache: string | null = useAuthStore.getState().sesion?.usuario ?? null
useAuthStore.subscribe((estado) => {
    const actual = estado.sesion?.usuario ?? null
    if (actual !== usuarioEnCache) {
        usuarioEnCache = actual
        queryClient.clear()
    }
})

/** Todas las rutas de la app para una ubicación dada: PestanasPanels la pinta una vez por pestaña abierta. */
function RutasApp({ ubicacion }: { ubicacion: Location }) {
    return (
        <Routes location={ubicacion}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/mantenimiento/preventivo/nueva" element={<ProtectedRoute permiso={PERMISOS.CREAR_ORDEN_PREVENTIVO}><NuevaOrdenPreventivaPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/preventivo/ordenes" element={<ProtectedRoute permiso={PERMISOS.MANTENIMIENTO}><ListadoPreventivoPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/preventivo/programacion" element={<ProtectedRoute permiso={PERMISOS.MANTENIMIENTO}><ProgramacionPreventivaPage modo="consulta" /></ProtectedRoute>} />
            <Route path="/mantenimiento/preventivo/actividades" element={<ProtectedRoute permiso={PERMISOS.MANTENIMIENTO}><ProgramacionPreventivaPage modo="todas" /></ProtectedRoute>} />
            <Route path="/mantenimiento/correctivo/nueva" element={<ProtectedRoute permiso={PERMISOS.CREAR_ORDEN_CORRECTIVO}><NuevaOrdenCorrectivaPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/correctivo/ordenes" element={<ProtectedRoute permiso={PERMISOS.MANTENIMIENTO}><ListadoCorrectivoPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/alertas" element={<ProtectedRoute permiso={PERMISOS.MANTENIMIENTO}><AlertasPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/nuevo" element={<ProtectedRoute permiso={PERMISOS.CREAR_EQUIPO_MAQUINARIA}><EquipoNuevoPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/equipos" element={<ProtectedRoute permiso={PERMISOS.VER_EQUIPOS_MAQUINARIA}><ListadoEquiposPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/categorias" element={<ProtectedRoute permiso={PERMISOS.GESTIONAR_CATEGORIAS_MAQUINARIA}><CategoriasPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/componentes" element={<ProtectedRoute permiso={PERMISOS.GESTIONAR_COMPONENTES_MAQUINARIA}><ComponentesPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/ingresar-lectura" element={<ProtectedRoute permiso={PERMISOS.REGISTRAR_LECTURA_MAQUINARIA}><IngresarLecturaPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/lecturas" element={<ProtectedRoute permiso={PERMISOS.VER_LECTURAS_MAQUINARIA}><LecturasPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/equipos-lectura" element={<ProtectedRoute permiso={PERMISOS.VER_EQUIPOS_MAQUINARIA}><LecturaEquiposPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/movimientos" element={<ProtectedRoute permiso={PERMISOS.GESTIONAR_MOVIMIENTOS_MAQUINARIA}><MovimientosPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/historia" element={<ProtectedRoute permiso={PERMISOS.VER_HISTORIA_MAQUINARIA}><HistoriaEquipoPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/historial-tecnico" element={<ProtectedRoute permiso={PERMISOS.VER_HISTORIAL_TECNICO_MAQUINARIA}><HistorialTecnicoPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/historial-repuestos" element={<ProtectedRoute permiso={PERMISOS.VER_HISTORIAL_REPUESTOS_MAQUINARIA}><HistorialRepuestosPage /></ProtectedRoute>} />
            <Route path="/mantenimiento/maquinaria/duplicar-actividades" element={<ProtectedRoute permiso={PERMISOS.DUPLICAR_ACTIVIDADES_MAQUINARIA}><DuplicarActividadesPage /></ProtectedRoute>} />
            <Route path="/tickets/mis" element={<MisTicketsPage />} />
            <Route path="/tickets/aprobador" element={<ProtectedRoute permiso={PERMISOS.APROBADOR_TICKETS}><TableroTicketsPage /></ProtectedRoute>} />

            {/* Egreso/Anticipos: protegido por VER_EGRESO */}
            <Route path="/egreso" element={
                <ProtectedRoute permiso={PERMISOS.EGRESO}><EgresoPage /></ProtectedRoute>
            } />

            {/* Maestros del egreso en una página con pestañas (conceptos, camiones, tarifas, cuenta contable, maquinaria).
                Entra quien tenga cualquiera de sus permisos; cada pestaña se muestra según el suyo. */}
            <Route path="/maestro/egresos-fijos" element={
                <ProtectedRoute algunPermiso={[PERMISOS.EGRESOS_FIJOS, PERMISOS.CONCEPTOS, PERMISOS.INTERFAZ_CONTABLE, PERMISOS.MAQUINARIA]}><MaestroEgresoPage /></ProtectedRoute>
            } />
            {/* Rutas viejas: llevan a su pestaña */}
            <Route path="/maestro/relacion-conceptos" element={<Navigate to="/maestro/egresos-fijos?tab=conceptos" replace />} />
            <Route path="/maestro/maquinaria" element={<Navigate to="/maestro/egresos-fijos?tab=maquinaria" replace />} />
            <Route path="/maestro/interfaz-contable-vehiculos" element={<Navigate to="/maestro/egresos-fijos?tab=cuentas" replace />} />

            {/* Maestro de Cajas: protegido por VER_CAJAS (solo rol Administrador) */}
            <Route path="/maestro/cajas" element={
                <ProtectedRoute permiso={PERMISOS.CAJAS}><MaestroCajasPage /></ProtectedRoute>
            } />

            {/* Maestro de Cuentas Bancarias: protegido por VER_CUENTAS_BANCARIAS (solo rol Administrador) */}
            <Route path="/maestro/cuentas-bancarias" element={
                <ProtectedRoute permiso={PERMISOS.CUENTAS_BANCARIAS}><MaestroCuentasBancariasPage /></ProtectedRoute>
            } />

            {/* Módulos y Permisos (catálogo de seguridad): protegido por VER_MODULOS */}
            <Route path="/maestro/modulos" element={
                <ProtectedRoute permiso={PERMISOS.MODULOS}><MaestroModulosPage /></ProtectedRoute>
            } />

            {/* Organizar el menú lateral (configuración global): VER_MODULOS para entrar, EDITAR_MODULO para cambiar */}
            <Route path="/maestro/organizar-menu" element={
                <ProtectedRoute permiso={PERMISOS.MODULOS}><OrganizarMenuPage /></ProtectedRoute>
            } />

            {/* Gestión de Ventas: protegido por VER_RECIBO */}
            <Route path="/facturas/gestion-ventas" element={
                <ProtectedRoute permiso={PERMISOS.GESTION_VENTAS}><GestionVentasPage /></ProtectedRoute>
            } />

            {/* Dashboard ("/") queda SIN ProtectedRoute a propósito: es el
                destino al que ProtectedRoute redirige cuando falta un permiso,
                así que protegerlo con VER_DASHBOARD crearía un bucle de
                redirección para quien no lo tuviera. */}

            {/* Comercial */}
            <Route path="/clientes" element={<ProtectedRoute permiso={PERMISOS.CLIENTES}><ClientsPage /></ProtectedRoute>} />
            <Route path="/productos" element={<ProtectedRoute permiso={PERMISOS.PRODUCTOS}><ProductsPage /></ProtectedRoute>} />
            <Route path="/pedidos" element={<ProtectedRoute permiso={PERMISOS.PEDIDOS}><PedidosPage /></ProtectedRoute>} />
            <Route path="/ferreganga" element={<ProtectedRoute permiso={PERMISOS.FERREGANGA}><FerregangaPage /></ProtectedRoute>} />
            {/* /companias no está en el menú y no tiene permiso propio */}
            <Route path="/companias" element={<CompaniesPage />} />

            {/* Facturación */}
            <Route path="/facturas/analisis-financiero" element={<ProtectedRoute permiso={PERMISOS.ANALISIS_FINANCIERO}><AnalisisFinancieroPage /></ProtectedRoute>} />

            {/* Reportes: cada uno con su propio permiso de vista */}
            <Route path="/reportes" element={<ProtectedRoute permiso={PERMISOS.REPORTE_PEDIDOS}><ReportsPage /></ProtectedRoute>} />
            <Route path="/reportes/ventas" element={<ProtectedRoute permiso={PERMISOS.REPORTE_VENTAS}><SalesSummaryPage /></ProtectedRoute>} />
            <Route path="/reportes/vendedores" element={<ProtectedRoute permiso={PERMISOS.REPORTE_VENDEDORES}><VendorsPage /></ProtectedRoute>} />

            <Route path="/tesoreria/traslado-fondos" element={<ProtectedRoute permiso={PERMISOS.TRASLADO_FONDOS}><TrasladoFondosPage /></ProtectedRoute>} />
            <Route path="/maestro/roles" element={<ProtectedRoute permiso={PERMISOS.ROLES}><MaestroRolesPage /></ProtectedRoute>} />
            {/* Maestro de Usuarios es el acceso único a la administración de usuarios. */}
            <Route path="/maestro/usuarios" element={<ProtectedRoute permiso={PERMISOS.USUARIOS}><SecuritySettingsPage /></ProtectedRoute>} />
            <Route path="/maestro/descuentos-financieros" element={<ProtectedRoute permiso={PERMISOS.DESCUENTOS}><MaestroDescuentosFinancierosPage /></ProtectedRoute>} />
            <Route path="/tesoreria/recibo-caja" element={<ProtectedRoute permiso={PERMISOS.RECIBO_CAJA}><ReciboCajaPage /></ProtectedRoute>} />
            <Route path="/tesoreria/rc-anomalos" element={<ProtectedRoute permiso={PERMISOS.RC_ANOMALOS}><RcAnomalosPage /></ProtectedRoute>} />
            <Route path="/tesoreria/dashboard-recaudo" element={<ProtectedRoute permiso={PERMISOS.RECIBO_CAJA}><DashboardReciboCajaPage /></ProtectedRoute>} />
            <Route path="/tesoreria/entrega-recaudo" element={<ProtectedRoute permiso={PERMISOS.ENTREGA_RECAUDO}><TesoreriaEntregaRecaudoPage /></ProtectedRoute>} />
            <Route path="/tesoreria/confirmacion-transferencias" element={<ProtectedRoute permiso={PERMISOS.CONFIRMACION_TRANSFERENCIA}><ConfirmacionTransferenciasPage /></ProtectedRoute>} />
            <Route path="/tesoreria/parametros-rc" element={<ProtectedRoute permiso={PERMISOS.PARAMETROS_RC}><ParametrosReciboCajaPage /></ProtectedRoute>} />
            <Route path={RUTAS.asignarFacturas} element={<ProtectedRoute permiso={PERMISOS.ASIGNACION_COBRO}><AsignacionCobroPage /></ProtectedRoute>} />
            <Route path={RUTAS.mvpLogistica} element={<ProtectedRoute permiso={PERMISOS.ASIGNACION_COBRO}><MvpLogisticaPage /></ProtectedRoute>} />
            <Route path={RUTAS.ubicacionRc} element={<ProtectedRoute permiso={PERMISOS.ASIGNACION_COBRO}><UbicacionRcPage /></ProtectedRoute>} />
            {/* Compatibilidad con las rutas anteriores (favoritos, enlaces). */}
            {Object.entries(RUTAS_ANTERIORES).map(([desde, hacia]) => (
                <Route key={desde} path={desde} element={<Navigate to={hacia} replace />} />
            ))}
            <Route path="/personalizado/:itemId" element={<PersonalizadoPage />} />
            <Route path="/configuracion" element={<ProtectedRoute permiso={PERMISOS.CONFIGURACION}><SettingsPage /></ProtectedRoute>} />
            {/* Compatibilidad con enlaces antiguos, sin mantener un módulo duplicado. */}
            <Route path="/configuracion/seguridad" element={<Navigate to="/maestro/usuarios" replace />} />
            <Route path="/ayuda" element={<ProtectedRoute permiso={PERMISOS.AYUDA}><HelpPage /></ProtectedRoute>} />
            <Route path="/propuesta" element={<ProtectedRoute permiso={PERMISOS.PROPUESTA}><PropuestaPage /></ProtectedRoute>} />
        </Routes>
    )
}

function AppLayout() {
    useRegistrarUsoPestana()

    return (
        <AlarmaTransferenciasProvider><div className="min-h-screen bg-background">
            <div className="flex h-screen">
                <Sidebar />
                <div className="flex-1 flex flex-col overflow-hidden">
                    <Header />
                    <main className="flex-1 overflow-auto custom-scrollbar">
                        <PestanasPanels renderRutas={(ubicacion) => <RutasApp ubicacion={ubicacion} />} />
                    </main>
                </div>
            </div>
        </div></AlarmaTransferenciasProvider>
    )
}

function AppContent() {
    const location = useLocation()
    const isLoginPage = location.pathname === '/login'
    const [showInactivityModal, setShowInactivityModal] = useState(false)
    const { isAuthenticated, logout } = useAuth()

    // Manejar timeout de inactividad solo si no está en login.
    // useCallback con deps [] es obligatorio: useInactivityTimeout registra 6
    // listeners globales en window (mousemove, scroll, click, etc.) dentro de
    // un useEffect que depende de esta función. Sin memoizar, cada render de
    // AppContent le pasaba una función nueva y el efecto volvía a montar/
    // desmontar los 6 listeners en cada render — y cada mousemove global
    // termina llamando localStorage.setItem + clearTimeout + setTimeout de
    // forma síncrona, lo que se vuelve muy costoso con el mouse en movimiento.
    const handleInactivityTimeout = useCallback(() => {
        console.log('⏰ Tiempo de inactividad superado - cerrando sesión')
        localStorage.removeItem('auth_token')
        localStorage.removeItem('last_activity')
        setShowInactivityModal(true)
    }, [])

    // El hook siempre se ejecuta, pero internamente solo funciona si hay token
    useInactivityTimeout(handleInactivityTimeout)

    const handleCloseInactivityModal = useCallback(() => {
        setShowInactivityModal(false)
        logout()
    }, [logout])

    // Si no está autenticado y no está en login, mostrar nada (useAuth redirigirá)
    if (!isAuthenticated && !isLoginPage) {
        return null // Esperar a que useAuth redirija
    }

    if (isLoginPage) {
        return (
            <>
                <Routes><Route path="/login" element={<LoginPage />} /></Routes>
            </>
        )
    }

    // Solo mostrar el layout si está autenticado
    if (isAuthenticated) {
        return (
            <>
                <AppLayout />
                <FiltrosTablas />
                <InactivityModal isOpen={showInactivityModal} onClose={handleCloseInactivityModal} />
            </>
        )
    }

    return null
}

function App() {
    const { isDarkMode } = useUIStore()

    // Verificar token al cargar la aplicación
    useEffect(() => {
        const token = localStorage.getItem('auth_token')
        const currentPath = window.location.pathname

        console.log('🚀 Aplicación iniciada:', { hasToken: !!token, path: currentPath })

        // Si no hay token y no está en login, redirigir inmediatamente
        if (!token && currentPath !== '/login') {
            console.log('🔒 Sin token al iniciar, redirigiendo a login')
            localStorage.removeItem('auth_token')
            localStorage.removeItem('last_activity')
            window.location.href = '/login'
        }
    }, [])

    useEffect(() => {
        const root = window.document.documentElement
        root.classList.remove('light', 'dark')
        root.classList.add(isDarkMode ? 'dark' : 'light')
    }, [isDarkMode])

    return (
        <QueryClientProvider client={queryClient}>
            <Avisos />
            <Router
                future={{
                    v7_startTransition: true,
                    v7_relativeSplatPath: true,
                }}
            >
                <AppContent />
            </Router>
        </QueryClientProvider>
    )
}

export default App
