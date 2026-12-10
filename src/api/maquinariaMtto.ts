import { apiClient } from './client'

const base = '/mantenimiento/maquinaria'
const dato = async <T>(p: Promise<{ data: { success: boolean; data: T } }>): Promise<T> => (await p).data.data
export interface Opcion { id: number; nombre: string }
export interface EquipoOpcion { id: number; placa: string | null; serie: string | null; categoria: string | null; activo?: boolean; marca?: string | null; modelo?: string | null }
export interface Equipo extends EquipoOpcion { codigo: string; nombre: string; marcaId: number; categoriaId: number; tipoLectura: 1 | 2; kilometraje: number | null; horometro: number | null; estadoNombre?: string; [key: string]: unknown }
export interface CatalogosEquipo { categorias: Opcion[]; marcas: { vehiculos: Opcion[]; motores: Opcion[]; baterias: Opcion[]; llantas: Opcion[] }; tiposEje: (Opcion & { categoriaId: number })[]; tiposLlanta: Opcion[]; ubicaciones: Opcion[]; aseguradoras: Opcion[]; conductores: Opcion[]; tiposLectura: Opcion[]; tiposMotor: string[] }
export interface Categoria extends Opcion { tipo: number; comentarios: string | null; activo: boolean }
export interface Subcomponente { id?: number; nombre: string; categoriaEstadoId: number; basico: boolean; activo: boolean; foto?: string | null }
export interface Componente extends Opcion { codigo: string; orden: number | null; observaciones: string | null; activo: boolean; totalSubcomponentes: number; subcomponentes?: Subcomponente[] }
export interface EquipoLectura extends EquipoOpcion { codigo: string; nombre: string; tipoLectura: 1 | 2; valorActual: number | null; estadoNombre: string }
export interface Lectura { id: number; equipoId: number; fecha: string; valor: number; tipo: 1 | 2; ingresoManual: boolean; disponible: boolean }
export interface CatalogosMovimiento { equipos: EquipoOpcion[]; personas: Opcion[]; ubicaciones: Opcion[] }
export interface Movimiento { id: number; equipoId: number; categoria: string | null; serie: string | null; origen: string | null; destino: string | null; salida: string; llegadaAprox: string; conductor: string | null; operador: string | null; comentarios: string | null; activo: number }
export interface Historia { equipo: EquipoOpcion; mantenimientos: Record<string, unknown>[]; actividades: Record<string, unknown>[]; lecturas: Record<string, unknown>[]; repuestos: Record<string, unknown>[]; combustible: Record<string, unknown>[] }
export interface ConsultaHistorial { registros: Record<string, unknown>[] }
export interface ActividadCopiar { id: number; actividad: string; tipoLectura: string; ciclos: number; proximo: number | null }
export const maquinariaMttoApi = {
  equipos: (params?: Record<string, unknown>) => dato<Equipo[]>(apiClient.get(`${base}/equipos`, { params })),
  equipo: (id: number) => dato<Equipo>(apiClient.get(`${base}/equipos/${id}`)),
  catalogosEquipo: () => dato<CatalogosEquipo>(apiClient.get(`${base}/equipos/catalogos`)),
  guardarEquipo: (body: Record<string, unknown>, id?: number) => dato<Equipo>(id ? apiClient.patch(`${base}/equipos/${id}`, body) : apiClient.post(`${base}/equipos`, body)),
  estadoEquipo: (id: number, activo: boolean) => dato<Equipo>(apiClient.patch(`${base}/equipos/${id}/estado`, { activo })),
  categorias: (params?: Record<string, unknown>) => dato<Categoria[]>(apiClient.get(`${base}/categorias`, { params })),
  guardarCategoria: (body: Record<string, unknown>, id?: number) => dato<Categoria>(id ? apiClient.patch(`${base}/categorias/${id}`, body) : apiClient.post(`${base}/categorias`, body)),
  estadoCategoria: (id: number, activo: boolean) => dato<Categoria>(apiClient.patch(`${base}/categorias/${id}/estado`, { activo })),
  componentes: (params?: Record<string, unknown>) => dato<Componente[]>(apiClient.get(`${base}/componentes`, { params })),
  componente: (id: number) => dato<Componente>(apiClient.get(`${base}/componentes/${id}`)),
  catalogosComponente: () => dato<{ categoriasRevision: Opcion[] }>(apiClient.get(`${base}/componentes/catalogos`)),
  guardarComponente: (body: Record<string, unknown>, id?: number) => dato<Componente>(id ? apiClient.patch(`${base}/componentes/${id}`, body) : apiClient.post(`${base}/componentes`, body)),
  estadoComponente: (id: number, activo: boolean) => dato<Componente>(apiClient.patch(`${base}/componentes/${id}/estado`, { activo })),
  equiposLectura: () => dato<EquipoLectura[]>(apiClient.get(`${base}/lecturas/equipos`)),
  lecturas: (params: { equipoId: number; desde?: string; hasta?: string }) => dato<Lectura[]>(apiClient.get(`${base}/lecturas`, { params })),
  registrarLectura: (body: { equipoId: number; fecha: string; valor: number }) => dato<Lectura>(apiClient.post(`${base}/lecturas`, body)),
  movimientos: () => dato<Movimiento[]>(apiClient.get(`${base}/movimientos`)),
  catalogosMovimiento: () => dato<CatalogosMovimiento>(apiClient.get(`${base}/movimientos/catalogos`)),
  crearMovimiento: (body: Record<string, unknown>) => dato<{ id: number }>(apiClient.post(`${base}/movimientos`, body)),
  desactivarMovimiento: (id: number) => dato<{ id: number }>(apiClient.patch(`${base}/movimientos/${id}/desactivar`)),
  equiposHistoria: () => dato<EquipoOpcion[]>(apiClient.get(`${base}/historia/equipos`)),
  historia: (params: Record<string, unknown>) => dato<Historia>(apiClient.get(`${base}/historia`, { params })),
  tecnicos: () => dato<Opcion[]>(apiClient.get(`${base}/historial-tecnico/tecnicos`)),
  historialTecnico: (params: Record<string, unknown>) => dato<ConsultaHistorial>(apiClient.get(`${base}/historial-tecnico`, { params })),
  repuestos: (q: string) => dato<(Opcion & { referencia: string | null })[]>(apiClient.get(`${base}/historial-repuestos/catalogo`, { params: { q } })),
  historialRepuestos: (params: Record<string, unknown>) => dato<ConsultaHistorial>(apiClient.get(`${base}/historial-repuestos`, { params })),
  actividadesEquipo: (id: number) => dato<ActividadCopiar[]>(apiClient.get(`${base}/duplicar-actividades/${id}`)),
  duplicarActividades: (origenId: number, destinoId: number) => dato<{ origen: number; copiadas: number; destino: number }>(apiClient.post(`${base}/duplicar-actividades`, { origenId, destinoId })),
}
