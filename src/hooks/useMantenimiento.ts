import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { alertasApi, correctivoApi, dashboardMantenimientoApi, preventivoApi, type EstadoFiltro, type RangoDashboard } from '@/api/mantenimiento'

export const useCatalogosPreventivo = () => useQuery({ queryKey: ['mantenimiento', 'preventivo', 'catalogos'], queryFn: preventivoApi.catalogos, staleTime: 60_000 })
export const useOrdenesPreventivas = (pagina: number, estado: EstadoFiltro, q: string) => useQuery({ queryKey: ['mantenimiento', 'preventivo', 'ordenes', pagina, estado, q], queryFn: () => preventivoApi.ordenes({ pagina, limite: 25, estado, q }) })
export const useOrdenPreventiva = (clave: string | null) => useQuery({ queryKey: ['mantenimiento', 'preventivo', 'orden', clave], queryFn: () => preventivoApi.detalle(clave!), enabled: !!clave })
export const useProgramacion = (modo: 'consulta' | 'todas') => useQuery({ queryKey: ['mantenimiento', 'preventivo', 'programacion', modo], queryFn: () => preventivoApi.programacion(modo) })
export const useInsumosProgramados = (id: number | null) => useQuery({ queryKey: ['mantenimiento', 'preventivo', 'insumos', id], queryFn: () => preventivoApi.insumos(id!), enabled: id !== null })
export const useCatalogosCorrectivo = () => useQuery({ queryKey: ['mantenimiento', 'correctivo', 'catalogos'], queryFn: correctivoApi.catalogos, staleTime: 60_000 })
export const useOrdenesCorrectivas = (pagina: number, estado: EstadoFiltro, q: string) => useQuery({ queryKey: ['mantenimiento', 'correctivo', 'ordenes', pagina, estado, q], queryFn: () => correctivoApi.ordenes({ pagina, limite: 25, estado, q }) })
export const useOrdenCorrectiva = (id: number | null) => useQuery({ queryKey: ['mantenimiento', 'correctivo', 'orden', id], queryFn: () => correctivoApi.detalle(id!), enabled: id !== null })
export const useResumenAlertas = () => useQuery({ queryKey: ['mantenimiento', 'alertas', 'resumen'], queryFn: alertasApi.resumen, staleTime: 15_000 })
export const useDetalleAlertas = (estado: number | null, placa: string) => useQuery({ queryKey: ['mantenimiento', 'alertas', 'detalle', estado, placa], queryFn: () => alertasApi.detalle({ estado: estado ?? undefined, placa: placa || undefined }), enabled: estado !== null || !!placa.trim() })
export const useGestionPreventiva = (desde?: string, hasta?: string) => useQuery({ queryKey: ['mantenimiento', 'alertas', 'gestion', desde, hasta], queryFn: () => alertasApi.gestion({ desde, hasta }) })
export const useDetalleGestion = (nombre: string | null, desde?: string, hasta?: string) => useQuery({ queryKey: ['mantenimiento', 'alertas', 'gestion', 'detalle', nombre, desde, hasta], queryFn: () => alertasApi.detalleGestion({ nombre: nombre!, desde, hasta }), enabled: nombre !== null })
export const useOpcionesVehiculos = () => useQuery({ queryKey: ['mantenimiento', 'dashboard', 'vehiculos', 'opciones'], queryFn: dashboardMantenimientoApi.opcionesVehiculos, staleTime: 60_000 })
export const useGastosVehiculos = (anio: number, placa = '') => useQuery({ queryKey: ['mantenimiento', 'dashboard', 'vehiculos', anio, placa], queryFn: () => dashboardMantenimientoApi.gastosVehiculos(anio, placa) })
export const useRendimiento = (rango: RangoDashboard = {}, habilitado = true) => useQuery({ queryKey: ['mantenimiento', 'dashboard', 'rendimiento', rango.desde, rango.hasta], queryFn: () => dashboardMantenimientoApi.rendimiento(rango), enabled: habilitado })
export const useDashboardAnticipos = (rango: RangoDashboard = {}, habilitado = true) => useQuery({ queryKey: ['mantenimiento', 'dashboard', 'anticipos', rango.desde, rango.hasta], queryFn: () => dashboardMantenimientoApi.anticipos(rango), enabled: habilitado })
export const useAccionMantenimiento = () => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (accion: () => Promise<unknown>) => accion(), onSuccess: () => { void qc.invalidateQueries({ queryKey: ['mantenimiento'] }) } })
}
