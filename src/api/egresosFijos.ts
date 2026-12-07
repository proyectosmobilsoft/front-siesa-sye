import { apiClient } from './client'

export type ModoTarifa = 'FIJO' | 'POR_TON'

export interface CatalogoConcepto {
    id: number
    nombre: string
}

export interface CatalogoTramo {
    id: number
    nombre: string
    tipo: string | null
}

export interface TipoCamion {
    id: number
    nombre: string
    peso_ton: number
    redondear: boolean
    estado: boolean
    vehiculos: number
}

export interface EgresosFijosCatalogos {
    conceptos: CatalogoConcepto[]
    tramos: CatalogoTramo[]
    tipos_camion: TipoCamion[]
    modos: ModoTarifa[]
}

export interface GuardarTipoCamionDto {
    nombre: string
    peso_ton: number
    redondear: boolean
    estado: boolean
}

export interface VehiculoTipoCamion {
    maquinaria_cod: number
    placa: string | null
    nombre: string | null
    tipo_camion_id: number | null
    tipo_camion: string | null
    peso_ton: number | null
}

export interface TarifaEgresoFijo {
    id: number
    concepto_id: number
    concepto: string
    tramo_id: number
    tramo: string
    tipo_tramo: string | null
    tipo_camion_id: number
    tipo_camion: string
    peso_ton: number
    modo: ModoTarifa
    valor: number
    estado: boolean
}

export interface GuardarTarifaDto {
    concepto_id: number
    tramo_id: number
    tipo_camion_id: number
    modo: ModoTarifa
    valor: number
    estado: boolean
}

interface ApiResponse<T> {
    success: boolean
    data: T
    message?: string
}

const BASE = '/maestros/egresos-fijos'

export const egresosFijosApi = {
    catalogos: async (): Promise<EgresosFijosCatalogos> => {
        const response = await apiClient.get<ApiResponse<EgresosFijosCatalogos>>(`${BASE}/catalogos`)
        const raw = response.data
        return raw?.data ?? { conceptos: [], tramos: [], tipos_camion: [], modos: ['FIJO', 'POR_TON'] }
    },

    listarTiposCamion: async (): Promise<TipoCamion[]> => {
        const response = await apiClient.get<ApiResponse<TipoCamion[]> | TipoCamion[]>(`${BASE}/tipos-camion`)
        const raw = response.data
        return Array.isArray(raw) ? raw : (raw?.data ?? [])
    },

    crearTipoCamion: async (data: GuardarTipoCamionDto, silenciarAviso = false): Promise<ApiResponse<TipoCamion>> => {
        const response = await apiClient.post<ApiResponse<TipoCamion>>(`${BASE}/tipos-camion`, data, { silenciarAviso })
        return response.data
    },

    actualizarTipoCamion: async (
        id: number,
        data: GuardarTipoCamionDto,
        silenciarAviso = false,
    ): Promise<ApiResponse<TipoCamion>> => {
        const response = await apiClient.put<ApiResponse<TipoCamion>>(`${BASE}/tipos-camion/${id}`, data, { silenciarAviso })
        return response.data
    },

    eliminarTipoCamion: async (id: number, silenciarAviso = false): Promise<ApiResponse<null>> => {
        const response = await apiClient.delete<ApiResponse<null>>(`${BASE}/tipos-camion/${id}`, { silenciarAviso })
        return response.data
    },

    listarVehiculos: async (): Promise<VehiculoTipoCamion[]> => {
        const response = await apiClient.get<ApiResponse<VehiculoTipoCamion[]> | VehiculoTipoCamion[]>(`${BASE}/vehiculos`)
        const raw = response.data
        return Array.isArray(raw) ? raw : (raw?.data ?? [])
    },

    asignarTipoCamionVehiculo: async (
        maquinariaCod: number,
        tipo_camion_id: number | null,
        silenciarAviso = false,
    ): Promise<ApiResponse<VehiculoTipoCamion>> => {
        const response = await apiClient.put<ApiResponse<VehiculoTipoCamion>>(
            `${BASE}/vehiculos/${maquinariaCod}`,
            { tipo_camion_id },
            { silenciarAviso },
        )
        return response.data
    },

    listarTarifas: async (): Promise<TarifaEgresoFijo[]> => {
        const response = await apiClient.get<ApiResponse<TarifaEgresoFijo[]> | TarifaEgresoFijo[]>(`${BASE}/tarifas`)
        const raw = response.data
        return Array.isArray(raw) ? raw : (raw?.data ?? [])
    },

    crearTarifa: async (data: GuardarTarifaDto, silenciarAviso = false): Promise<ApiResponse<TarifaEgresoFijo>> => {
        const response = await apiClient.post<ApiResponse<TarifaEgresoFijo>>(`${BASE}/tarifas`, data, { silenciarAviso })
        return response.data
    },

    actualizarTarifa: async (
        id: number,
        data: GuardarTarifaDto,
        silenciarAviso = false,
    ): Promise<ApiResponse<TarifaEgresoFijo>> => {
        const response = await apiClient.put<ApiResponse<TarifaEgresoFijo>>(`${BASE}/tarifas/${id}`, data, { silenciarAviso })
        return response.data
    },

    eliminarTarifa: async (id: number, silenciarAviso = false): Promise<ApiResponse<null>> => {
        const response = await apiClient.delete<ApiResponse<null>>(`${BASE}/tarifas/${id}`, { silenciarAviso })
        return response.data
    },
}
