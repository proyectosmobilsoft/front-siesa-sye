import { apiClient } from './client'

/** Fila de la whitelist enriquecida con la data real de SIESA (join hecho en el backend) */
export interface CuentaBancariaConfig {
    /** Con listarConfig sin `conductor` llega null (no hay fila de whitelist); solo el maestro admin lo usa */
    id: number
    activa: boolean | number
    fecha_creacion?: string
    creado_por?: string | null
    f026_id_cia: number
    f026_id: string
    f026_descripcion: string
    f026_id_banco?: string
    f026_nro_cuenta?: string
    /** Centros de operación cuyos conductores ven la cuenta; vacío = la ven todos */
    centros_operacion?: string[]
    /** Ids de los roles a los que les llega el aviso de las transferencias de esta cuenta; vacío = todos los aprobadores */
    roles_aviso?: number[]
}

export interface CuentaBancariaConfigDto {
    id_cia: number
    id_cuenta: string
    /** Qué conductores la ven: lista de centros (001, 002); vacía = todos. Si se omite al editar, no cambia */
    centros_operacion?: string[]
    /** A qué roles les llega el aviso de transferencias de esta cuenta (vacía = todos los aprobadores). Si se omite al editar, no cambia */
    roles_aviso?: number[]
}

/** Fila real de t026_mm_cuentas_bancarias (SIESA), campos relevantes para el selector/tabla */
export interface CuentaBancariaSiesa {
    f026_id_cia: number
    f026_id: string
    f026_descripcion: string
    f026_id_banco: string
    f026_nro_cuenta: string
}

export interface CuentaBancariaSiesaResponse {
    success: boolean
    total: number
    data: CuentaBancariaSiesa[]
}

export const maestroCuentasBancariasApi = {
    /** Público, sin JWT. Trae las cuentas reales de SIESA filtradas por la whitelist. */
    listarCatalogo: async (): Promise<CuentaBancariaSiesa[]> => {
        const response = await apiClient.get<{ success: boolean; data: CuentaBancariaSiesa[] }>('/maestros/cuentas-bancarias')
        return response.data.data ?? []
    },

    /** Admin, con JWT. Catálogo completo de SIESA sin filtrar, excluye las ya parametrizadas — para el select del modal. */
    listarCatalogoSiesa: async (): Promise<CuentaBancariaSiesa[]> => {
        const response = await apiClient.get<CuentaBancariaSiesaResponse>('/maestros/cuentas-bancarias-config/catalogo-siesa')
        return response.data.data ?? []
    },

    /**
     * Por defecto trae la whitelist (la que ve el conductor y administra el maestro).
     * `todas: true` trae todas las cuentas de SIESA, sin filtro (recibo de caja, transferencias).
     * `gestion: true` trae toda la lista con los centros de cada cuenta (el maestro); sin él, el API
     * devuelve solo las cuentas de los centros de operación de quien consulta.
     */
    listarConfig: async (soloActivas = true, todas = false, gestion = false): Promise<{ success: boolean; data: CuentaBancariaConfig[] }> => {
        const response = await apiClient.get('/maestros/cuentas-bancarias-config', { params: { activas: soloActivas, ...(todas ? { todas: true } : {}), ...(gestion ? { gestion: true } : {}) } })
        return response.data
    },

    crearConfig: async (data: CuentaBancariaConfigDto, silenciarAviso = false) => {
        const response = await apiClient.post('/maestros/cuentas-bancarias-config', data, { silenciarAviso })
        return response.data
    },

    actualizarConfig: async (id: number, data: CuentaBancariaConfigDto, silenciarAviso = false) => {
        const response = await apiClient.put(`/maestros/cuentas-bancarias-config/${id}`, data, { silenciarAviso })
        return response.data
    },

    eliminarConfig: async (id: number) => {
        const response = await apiClient.delete(`/maestros/cuentas-bancarias-config/${id}`)
        return response.data
    },

    reactivarConfig: async (id: number) => {
        const response = await apiClient.patch(`/maestros/cuentas-bancarias-config/${id}/reactivar`)
        return response.data
    },
}
