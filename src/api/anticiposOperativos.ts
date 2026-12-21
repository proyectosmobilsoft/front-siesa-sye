import { apiClient } from './client'
import { AnticipoOperativo, AnticiposOperativosResponse, AnticipoOperativoCrearPayload, AnticipoOperativoUpdatePayload, CajaDesembolso, DesembolsoResult, DistribucionItem, DistribucionResponse, DocumentoEgreso, Legalizacion, LegalizacionGasto, LegalizacionResultado, RechazarGastoResultado, DispersionCatalogos, DispersionItemPayload, DispersionRealizada, MantenimientoPendiente, LegalizacionPlaca, GastosPorPlaca, EgresoDispersable, DevolucionesEgreso, CuadreCaja, EstimacionFijos, PesoConductor, Soporte, SoportesResponse, TrazabilidadDispersion, HistorialEgreso, DesembolsosResumen } from './types'
import { withRetry } from '@/utils/retry'

export const anticiposOperativosApi = {
  cambiarEstado: async (id: number, payload: { estado: 'AUTORIZADA' | 'RECHAZADA' | 'ESPERA EFECTIVO'; observacion?: string }): Promise<AnticipoOperativo> => {
    const response = await apiClient.patch<{ success: boolean; data: AnticipoOperativo }>(
      `/anticipos-operativos/solicitudes/${id}/estado`, payload, { silenciarAviso: true }
    )
    return response.data.data
  },

  dispersionCatalogos: async (): Promise<DispersionCatalogos> => {
    const response = await apiClient.get<{ success: boolean; data: DispersionCatalogos }>('/anticipos-operativos/dispersion/catalogos', { silenciarAviso: true })
    return response.data.data
  },

  pesoConductor: async (id: number): Promise<PesoConductor> => {
    const response = await apiClient.get<{ success: boolean; data: PesoConductor }>(`/anticipos-operativos/dispersion/peso-conductor/${id}`, { silenciarAviso: true })
    return response.data.data
  },

  estimarFijos: async (tramoId: number, maquinariaCod: number, toneladas: number | null): Promise<EstimacionFijos> => {
    const response = await apiClient.get<{ success: boolean; data: EstimacionFijos }>('/anticipos-operativos/dispersion/estimar-fijos', {
      params: { tramo_id: tramoId, maquinaria_cod: maquinariaCod, ...(toneladas ? { toneladas } : {}) },
      silenciarAviso: true,
    })
    return response.data.data
  },

  egresosDispersables: async (): Promise<EgresoDispersable[]> => {
    const response = await apiClient.get<{ success: boolean; data: EgresoDispersable[] }>('/anticipos-operativos/dispersion/egresos', { silenciarAviso: true })
    return response.data.data
  },

  devolucionesEgreso: async (): Promise<DevolucionesEgreso> => {
    const response = await apiClient.get<{ success: boolean; data: DevolucionesEgreso }>('/anticipos-operativos/dispersion/devoluciones', { silenciarAviso: true })
    return response.data.data
  },

  cuadrePersonas: async (): Promise<{ id: number; nombre: string }[]> => {
    const response = await apiClient.get<{ success: boolean; data: { id: number; nombre: string }[] }>('/anticipos-operativos/dispersion/cuadre-personas', { silenciarAviso: true })
    return response.data.data
  },

  /** PDF del cuadre semanal (mismo formato del cierre semanal de Vehiman). */
  cuadreSemanalPdf: async (desde: string, hasta: string, usuarioId: number): Promise<Blob> => {
    const response = await apiClient.get<Blob>('/anticipos-operativos/dispersion/cuadre-semanal/pdf', { params: { desde, hasta, usuario_id: usuarioId }, responseType: 'blob', silenciarAviso: true })
    return new Blob([response.data], { type: 'application/pdf' })
  },

  /** Gasto legalizado por placa del cuadre semanal (para el Excel). */
  gastosPorPlaca: async (desde: string, hasta: string, usuarioId: number): Promise<GastosPorPlaca> => {
    const response = await apiClient.get<{ success: boolean; data: GastosPorPlaca }>('/anticipos-operativos/dispersion/cuadre-semanal/gastos-por-placa', { params: { desde, hasta, usuario_id: usuarioId }, silenciarAviso: true })
    return response.data.data
  },

  cuadreCaja: async (desde?: string, hasta?: string, usuarioId?: number): Promise<CuadreCaja> => {
    const response = await apiClient.get<{ success: boolean; data: CuadreCaja }>('/anticipos-operativos/dispersion/cuadre-caja', {
      params: { ...(desde && hasta ? { desde, hasta } : {}), ...(usuarioId ? { usuario_id: usuarioId } : {}) },
      silenciarAviso: true,
    })
    return response.data.data
  },

  dispersionesDelEgreso: async (id: number): Promise<DispersionRealizada[]> => {
    const response = await apiClient.get<{ success: boolean; data: DispersionRealizada[] }>(`/anticipos-operativos/solicitudes/${id}/dispersiones`, { silenciarAviso: true })
    return response.data.data
  },

  mantenimientoPendientes: async (): Promise<MantenimientoPendiente[]> => {
    const response = await apiClient.get<{ success: boolean; data: MantenimientoPendiente[] }>('/anticipos-operativos/dispersion/mantenimiento', { silenciarAviso: true })
    return response.data.data
  },

  agregarGastosMantenimiento: async (id: number, gastos: NonNullable<DispersionItemPayload['gastos']>) => {
    const response = await apiClient.post<{ success: boolean; data: { total_gastos: number; saldo: number } }>(
      `/anticipos-operativos/dispersiones/${id}/mantenimiento/gastos`, { gastos }, { silenciarAviso: true }
    )
    return response.data.data
  },

  quitarGastoMantenimiento: async (gastoId: number) => {
    const response = await apiClient.delete<{ success: boolean }>(`/anticipos-operativos/dispersion/mantenimiento/gastos/${gastoId}`, { silenciarAviso: true })
    return response.data
  },

  legalizarMantenimiento: async (id: number) => {
    const response = await apiClient.post<{ success: boolean; data: { total_gastos: number; saldo: number } }>(
      `/anticipos-operativos/dispersiones/${id}/mantenimiento/legalizar`, {}, { silenciarAviso: true }
    )
    return response.data.data
  },

  dispersar: async (id: number, payload: { tipo: 'TRANSPORTE' | 'MANTENIMIENTO'; fecha: string; hora: string; items: DispersionItemPayload[] }) => {
    const response = await apiClient.post<{ success: boolean; data: { total: number; disponible_restante: number } }>(
      `/anticipos-operativos/solicitudes/${id}/dispersar`, payload, { silenciarAviso: true }
    )
    return response.data.data
  },

  legalizacionesPorPlaca: async (placa: string): Promise<LegalizacionPlaca[]> => {
    const response = await apiClient.get<{ success: boolean; data: LegalizacionPlaca[] }>(
      '/anticipos-operativos/legalizaciones/por-placa', { params: { placa }, silenciarAviso: true }
    )
    return response.data.data
  },

  legalizaciones: async (estados?: string[]): Promise<Legalizacion[]> => {
    const response = await apiClient.get<{ success: boolean; data: Legalizacion[] }>(
      '/anticipos-operativos/legalizaciones', { params: estados?.length ? { estado: estados.join(',') } : undefined, silenciarAviso: true }
    )
    return response.data.data
  },

  historialEgreso: async (id: number): Promise<HistorialEgreso[]> => {
    const response = await apiClient.get<{ success: boolean; data: HistorialEgreso[] }>(`/anticipos-operativos/solicitudes/${id}/historial`, { silenciarAviso: true })
    return response.data.data
  },

  trazabilidadEgreso: async (id: number): Promise<TrazabilidadDispersion[]> => {
    const response = await apiClient.get<{ success: boolean; data: TrazabilidadDispersion[] }>(`/anticipos-operativos/solicitudes/${id}/trazabilidad`, { silenciarAviso: true })
    return response.data.data
  },

  legalizacionGastos: async (id: number): Promise<LegalizacionGasto[]> => {
    const response = await apiClient.get<{ success: boolean; data: LegalizacionGasto[] }>(`/anticipos-operativos/legalizaciones/${id}/gastos`, { silenciarAviso: true })
    return response.data.data
  },

  rechazarGastoLegalizacion: async (id: number, motivo: string): Promise<RechazarGastoResultado> => {
    const response = await apiClient.post<{ success: boolean; data: RechazarGastoResultado }>(
      `/anticipos-operativos/legalizaciones/gastos/${id}/rechazar`, { motivo }, { silenciarAviso: true }
    )
    return response.data.data
  },

  legalizacionAccion: async (id: number, accion: 'revisar' | 'aprobar' | 'rechazar' | 'enviar-contabilidad', body?: { motivo?: string }): Promise<LegalizacionResultado> => {
    const response = await apiClient.post<{ success: boolean; data: LegalizacionResultado }>(
      `/anticipos-operativos/legalizaciones/${id}/${accion}`, body ?? {}, { silenciarAviso: true, timeout: 120000 }
    )
    return response.data.data
  },

  documentos: async (tipo?: 'PCE' | 'PLC'): Promise<DocumentoEgreso[]> => {
    const response = await apiClient.get<{ success: boolean; data: DocumentoEgreso[] }>(
      '/anticipos-operativos/documentos', { params: tipo ? { tipo } : undefined, silenciarAviso: true }
    )
    return response.data.data
  },

  cajasDesembolso: async (): Promise<CajaDesembolso[]> => {
    const response = await apiClient.get<{ success: boolean; data: CajaDesembolso[] }>(
      '/anticipos-operativos/cajas-desembolso', { silenciarAviso: true }
    )
    return response.data.data
  },

  /** Resumen de desembolsos parciales de un egreso y saldo pendiente. */
  desembolsosSolicitud: async (id: number): Promise<DesembolsosResumen> => {
    const response = await apiClient.get<{ success: boolean; data: DesembolsosResumen }>(
      `/anticipos-operativos/solicitudes/${id}/desembolsos`, { silenciarAviso: true }
    )
    return response.data.data
  },

  /** Desembolso parcial o total: genera un PCE por el valor indicado. */
  desembolsarParcial: async (id: number, idCaja: CajaDesembolso['id_caja'], valor: number, fecha: string): Promise<DesembolsoResult> => {
    const response = await apiClient.post<{ success: boolean; data: DesembolsoResult }>(
      `/anticipos-operativos/solicitudes/${id}/desembolsos`, { id_caja: idCaja, valor, fecha }, { silenciarAviso: true }
    )
    return response.data.data
  },

  desembolsar: async (id: number, idCaja: CajaDesembolso['id_caja']): Promise<DesembolsoResult> => {
    const response = await apiClient.post<{ success: boolean; data: DesembolsoResult }>(
      `/anticipos-operativos/solicitudes/${id}/desembolsar`, { id_caja: idCaja }, { silenciarAviso: true }
    )
    return response.data.data
  },

  /** PDF del PCE generado al desembolsar. */
  desembolsoPdf: async (id: number): Promise<Blob> => {
    const response = await apiClient.get<Blob>(`/anticipos-operativos/solicitudes/${id}/desembolso-pdf`, { responseType: 'blob', silenciarAviso: true })
    return new Blob([response.data], { type: 'application/pdf' })
  },

  crear: async (payload: AnticipoOperativoCrearPayload): Promise<AnticipoOperativo> => {
    const response = await apiClient.post<{ success: boolean; data: AnticipoOperativo }>(
      '/anticipos-operativos/solicitudes', payload, { silenciarAviso: true }
    )
    return response.data.data
  },

  getSolicitudes: async (): Promise<AnticipoOperativo[]> => {
    return withRetry(async () => {
      const response = await apiClient.get<AnticiposOperativosResponse>(
        '/anticipos-operativos/solicitudes'
      )
      return response.data.data
    })
  },

  getDistribucion: async (anticipoId: number): Promise<DistribucionItem[]> => {
    return withRetry(async () => {
      const response = await apiClient.get<DistribucionResponse>(
        '/anticipos-operativos/distribucion',
        { params: { anticipoId } }
      )
      return response.data.data
    })
  },

  getSoportes: async (anticipoId: number): Promise<Soporte[]> => {
    return withRetry(async () => {
      const response = await apiClient.get<SoportesResponse>(
        `/anticipos-operativos/solicitudes/${anticipoId}/soportes`
      )
      return response.data.data
    })
  },

  update: async (id: number, payload: AnticipoOperativoUpdatePayload, silenciarAviso = false): Promise<AnticipoOperativo> => {
    return withRetry(async () => {
      const response = await apiClient.put<{ success: boolean; data: AnticipoOperativo }>(
        `/anticipos-operativos/solicitudes/${id}`,
        payload,
        { silenciarAviso }
      )
      return response.data.data
    })
  },
}
