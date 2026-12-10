import { apiClient } from './client'

const base = '/mantenimiento'
const dato = async <T>(promise: Promise<{ data: { success: boolean; data: T } }>): Promise<T> => (await promise).data.data
export type EstadoFiltro = 'todas' | 'abiertas' | 'cerradas'
export interface Opcion { id: number; nombre: string }
export interface Equipo { id: number; placa: string | null; categoria: string | null; serie: string | null; lectura: number | null; tipoLectura: number | null; estado: number | null }
export interface InsumoOpcion extends Opcion { referencia: string | null; costo: number | null }
export interface Catalogos { equipos: Equipo[]; tecnicos: Opcion[]; actividades: Opcion[]; insumos: InsumoOpcion[] }
export interface Pagina<T> { datos: T[]; total: number; pagina: number; limite: number }
export interface OrdenPreventiva { clave: string; id: number; fuente: 'actual' | 'historica'; equipoId: number; equipo: string | null; placa: string | null; fecha: string | null; fechaFinal: string | null; falla: string | null; observaciones: string | null; tecnico: string | null; estado: 'abierta' | 'cerrada'; costo: number | null }
export interface ActividadPreventiva { id: number; actividadId: number; actividad: string; fecha: string; horas: number; comentarios: string | null; estado: number }
export interface InsumoOrden { id: number; insumoId: number; insumo: string | null; cantidad: number; costo: number; total: number; referencia?: string | null }
export interface DetallePreventivo extends OrdenPreventiva { actividades: ActividadPreventiva[]; insumos: InsumoOrden[]; lecturaInicial?: string | null; lecturaFinal?: string | null }
export interface Programada { id: number; equipoId: number; equipo: string | null; placa: string | null; actividadId: number; actividad: string; tipoLectura: number; ciclos: number; inicial: number | null; proximo: number | null; fechaRegistro: string; ultimoMantenimiento: string | null; fechaAprox: string | null; tecnicoId: number | null; tecnico: string | null; ordenGenerada: number | null; lecturaActual: number | null; insumos: number; disponibleParaOrden: boolean; restante: number | null; alerta: boolean }
export interface InsumoProgramado { id: number; insumoId: number; nombre: string | null; referencia: string | null; cantidad: number; costo: number; total: number; componenteId: number }
export interface OrdenCorrectiva { id: number; codigo: string; equipoId: number; categoria: string | null; placa: string | null; fecha: string; fechaFinal: string | null; falla: string | null; diagnostico: string | null; tecnico: string | null; costo: number | null; estado: 'abierta' | 'cerrada' }
export interface ActividadCorrectiva { id: number; actividadId: number; actividad: string; fecha: string; horas: number; comentarios: string | null; estado: 'pendiente' | 'realizada' }
export interface DetalleCorrectivo extends OrdenCorrectiva { serie: string | null; tipoLectura: number | null; horaFinal: string | null; fechaDiagnostico: string | null; observaciones: string | null; tecnicoId: number | null; lecturaInicial: number | null; lecturaFinal: number | null; actividades: ActividadCorrectiva[]; insumos: InsumoOrden[] }
export interface ResumenAlertas { estados: { sinRevision: number; enRevision: number; resueltas: number }; maxDias: { sinRevision: number; enRevision: number }; promedioDias: number | null; gravedad: { alta: number; media: number; baja: number }; porVehiculo: { placa: string; total: number }[] }
export interface Alerta { id: number; fecha: string; placa: string; componente: string; observacion: string; gravedad: number; gravedadNombre: string; estado: number; estadoNombre: string; dias: number }
export interface GestionPreventiva { desde: string; hasta: string; total: number; salidas: number; conceptos: { nombre: string; valor: number; salidas: number; porcentaje: number }[] }
export interface LineaGestion { id: number; fecha: string; codigoInsumo: number; insumo: string | null; documento: string | null; cantidad: number; costo: number; total: number; proveedor: string | null; placa: string | null; ubicacion: string | null }
export interface OpcionesVehiculos { anios: number[]; placas: string[] }
export interface GastosVehiculos { anio: number; placa: string | null; lineas: number; meses: { mes: number; costo: number }[]; insumos: { nombre: string; meses: number[]; total: number }[]; totalCosto: number; lectura: { unidad: string; meses: (number | null)[] } | null }
export interface RangoDashboard { desde?: string; hasta?: string }
export interface Rendimiento { desde: string; hasta: string; vehiculos: { placa: string; km: number; galones: number; rendimiento: number | null }[]; totales: { km: number; galones: number; rendimiento: number | null } }
export interface DashboardAnticipos { desde: string; hasta: string; estados: { enViaje: number; porAprobar: number; conNovedades: number; aprobado: number; noAprobado: number }; conductor: TotalesAnticipo; mantenimiento: TotalesAnticipo; totalConceptos: number; conceptos: { nombre: string; valor: number; porcentaje: number }[]; topConductores: { nombre: string; valor: number }[] }
export interface TotalesAnticipo { anticipo: number; gastos: number; saldo: number; devuelto: number }
export const preventivoApi = {
  catalogos: () => dato<Catalogos>(apiClient.get(`${base}/preventivo/catalogos`)),
  ordenes: (params: { pagina: number; limite: number; estado: EstadoFiltro; q: string }) => dato<Pagina<OrdenPreventiva>>(apiClient.get(`${base}/preventivo/ordenes`, { params })),
  detalle: (clave: string) => dato<DetallePreventivo>(apiClient.get(`${base}/preventivo/ordenes/${encodeURIComponent(clave)}`)),
  crear: (body: Record<string, unknown>) => dato<DetallePreventivo>(apiClient.post(`${base}/preventivo/ordenes`, body)),
  accion: (id: number, ruta: string, body?: Record<string, unknown>) => dato<DetallePreventivo>(apiClient.patch(`${base}/preventivo/ordenes/${id}${ruta}`, body)),
  agregarActividad: (id: number, body: Record<string, unknown>) => dato<DetallePreventivo>(apiClient.post(`${base}/preventivo/ordenes/${id}/actividades`, body)),
  programacion: (modo: 'consulta' | 'todas') => dato<Programada[]>(apiClient.get(`${base}/preventivo/programacion`, { params: { modo } })),
  crearProgramacion: (body: Record<string, unknown>) => dato<Programada>(apiClient.post(`${base}/preventivo/programacion`, body)),
  insumos: (id: number) => dato<InsumoProgramado[]>(apiClient.get(`${base}/preventivo/programacion/${id}/insumos`)),
  programar: (id: number, ruta: string, body?: Record<string, unknown>) => dato<unknown>(apiClient.patch(`${base}/preventivo/programacion/${id}${ruta}`, body)),
  agregarInsumo: (id: number, body: Record<string, unknown>) => dato<unknown>(apiClient.post(`${base}/preventivo/programacion/${id}/insumos`, body)),
  generarOrden: (id: number) => dato<DetallePreventivo>(apiClient.post(`${base}/preventivo/programacion/${id}/orden`)),
}
export const correctivoApi = {
  catalogos: () => dato<Catalogos>(apiClient.get(`${base}/correctivo/catalogos`)),
  ordenes: (params: { pagina: number; limite: number; estado: EstadoFiltro; q: string }) => dato<Pagina<OrdenCorrectiva>>(apiClient.get(`${base}/correctivo/ordenes`, { params })),
  detalle: (id: number) => dato<DetalleCorrectivo>(apiClient.get(`${base}/correctivo/ordenes/${id}`)),
  crear: (body: Record<string, unknown>) => dato<DetalleCorrectivo>(apiClient.post(`${base}/correctivo/ordenes`, body)),
  accion: (id: number, ruta: string, body?: Record<string, unknown>) => dato<DetalleCorrectivo>(apiClient.patch(`${base}/correctivo/ordenes/${id}${ruta}`, body)),
  agregarActividad: (id: number, body: Record<string, unknown>) => dato<DetalleCorrectivo>(apiClient.post(`${base}/correctivo/ordenes/${id}/actividades`, body)),
  agregarInsumo: (id: number, body: Record<string, unknown>) => dato<DetalleCorrectivo>(apiClient.post(`${base}/correctivo/ordenes/${id}/insumos`, body)),
}
export const alertasApi = {
  resumen: () => dato<ResumenAlertas>(apiClient.get(`${base}/alertas`)),
  detalle: (params: { estado?: number; placa?: string }) => dato<Alerta[]>(apiClient.get(`${base}/alertas/detalle`, { params })),
  gestion: (params?: { desde?: string; hasta?: string }) => dato<GestionPreventiva>(apiClient.get(`${base}/alertas/gestion-preventiva`, { params })),
  detalleGestion: (params: { nombre: string; desde?: string; hasta?: string }) => dato<LineaGestion[]>(apiClient.get(`${base}/alertas/gestion-preventiva/detalle`, { params })),
}
export const dashboardMantenimientoApi = {
  opcionesVehiculos: () => dato<OpcionesVehiculos>(apiClient.get(`${base}/dashboard/vehiculos/opciones`)),
  gastosVehiculos: (anio: number, placa = '') => dato<GastosVehiculos>(apiClient.get(`${base}/dashboard/vehiculos`, { params: { anio, placa: placa || undefined } })),
  rendimiento: (params: RangoDashboard = {}) => dato<Rendimiento>(apiClient.get(`${base}/dashboard/rendimiento`, { params })),
  anticipos: (params: RangoDashboard = {}) => dato<DashboardAnticipos>(apiClient.get(`${base}/dashboard/anticipos`, { params })),
}
