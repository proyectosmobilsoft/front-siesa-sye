import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
    AlertCircle,
    AlertTriangle,
    Edit,
    Info,
    Loader2,
    Plus,
    Receipt,
    RefreshCw,
    Search,
    SlidersHorizontal,
    Trash2,
    Truck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Modal } from '@/components/ui/modal'
import { Pestanas } from '@/components/ui/pestanas'
import { Cargando } from '@/components/ui/cargando'
import { BotonExcel } from '@/components/ui/boton-excel'
import { badgeClass } from '@/utils/badges'
import { formatters } from '@/utils/formatters'
import { usePermiso } from '@/hooks/usePermiso'
import { aviso } from '@/store/avisosStore'
import {
    egresosFijosApi,
    type EgresosFijosCatalogos,
    type ModoTarifa,
    type TarifaEgresoFijo,
    type TipoCamion,
    type VehiculoTipoCamion,
} from '@/api/egresosFijos'

export type TabEgresosFijos = 'tipos' | 'vehiculos' | 'tarifas'
type TabActiva = TabEgresosFijos

const QUERY_BASE = ['maestros', 'egresos-fijos'] as const

const extraerMensajeError = (err: unknown, fallback: string): string => {
    const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
    if (typeof apiMsg === 'string' && apiMsg.trim()) return apiMsg
    if (err instanceof Error && err.message.trim()) return err.message
    return fallback
}

const soloDigitos = (v: string) => v.replace(/\D/g, '')

const normalizar = (texto: string | null | undefined): string =>
    (texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const etiquetaModo = (modo: ModoTarifa): string => (modo === 'POR_TON' ? 'Por tonelada' : 'Valor fijo')

// ─── Modal: Crear / Editar Tipo de camión ─────────────────────────────────────

interface TipoCamionModalProps {
    isOpen: boolean
    onClose: () => void
    onSaved: () => void
    tipo: TipoCamion | null
}

const TipoCamionModal = ({ isOpen, onClose, onSaved, tipo }: TipoCamionModalProps) => {
    const isEditing = !!tipo
    const [nombre, setNombre] = useState(tipo?.nombre ?? '')
    const [pesoTon, setPesoTon] = useState(tipo != null ? String(tipo.peso_ton) : '')
    const [redondear, setRedondear] = useState(tipo ? tipo.redondear !== false : true)
    const [estado, setEstado] = useState(tipo ? tipo.estado : true)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const handleSave = async () => {
        if (!nombre.trim()) {
            setError('El nombre es obligatorio')
            return
        }
        const pesoNum = Number(pesoTon.trim().replace(',', '.'))
        if (!pesoTon.trim() || Number.isNaN(pesoNum) || pesoNum <= 0) {
            setError('Ingresa un peso en toneladas mayor a 0')
            return
        }

        try {
            setIsSubmitting(true)
            setError(null)

            const payload = {
                nombre: nombre.trim(),
                peso_ton: pesoNum,
                redondear,
                estado,
            }

            if (isEditing && tipo) {
                await egresosFijosApi.actualizarTipoCamion(tipo.id, payload, true)
                aviso.exito('Tipo de camión actualizado')
            } else {
                await egresosFijosApi.crearTipoCamion(payload, true)
                aviso.exito('Tipo de camión creado')
            }
            onSaved()
        } catch (err: unknown) {
            setError(extraerMensajeError(err, 'Error al guardar el tipo de camión'))
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={isEditing ? 'Editar tipo de camión' : 'Nuevo tipo de camión'}
            className="max-w-lg"
        >
            <div className="mt-3 space-y-4">
                {error && (
                    <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Nombre <span className="text-destructive">*</span>
                    </label>
                    <Input
                        placeholder="Ej. Sencillo, Doble troque, Tractomula"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        className="h-10"
                        autoComplete="off"
                    />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Peso en toneladas <span className="text-destructive">*</span>
                        </label>
                        <Input
                            inputMode="decimal"
                            placeholder="Ej. 10.5"
                            value={pesoTon}
                            onChange={(e) => setPesoTon(e.target.value.replace(/[^0-9.,]/g, ''))}
                            className="h-10 font-mono"
                            autoComplete="off"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estado</label>
                        <div
                            onClick={() => setEstado((s) => !s)}
                            className={`flex h-10 cursor-pointer select-none items-center justify-center gap-2 rounded-lg border-2 px-3 py-2 transition-all ${
                                estado
                                    ? 'border-green-500/50 bg-green-500/10 text-green-700 dark:text-green-400'
                                    : 'border-destructive/50 bg-destructive/10 text-destructive'
                            }`}
                        >
                            <div className={`h-2.5 w-2.5 rounded-full ${estado ? 'bg-green-500' : 'bg-destructive'}`} />
                            <span className="text-sm font-semibold">{estado ? 'Activo' : 'Inactivo'}</span>
                        </div>
                    </div>
                </div>

                <label className="flex cursor-pointer select-none items-center gap-2.5 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm">
                    <input
                        type="checkbox"
                        checked={redondear}
                        onChange={(e) => setRedondear(e.target.checked)}
                        className="h-4 w-4 rounded border-input accent-primary"
                    />
                    <span className="font-medium text-foreground">Redondear toneladas hacia arriba</span>
                </label>

                <div className="flex justify-end gap-3 border-t pt-4">
                    <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
                        Cancelar
                    </Button>
                    <Button type="button" onClick={() => void handleSave()} disabled={isSubmitting} className="gap-2">
                        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        {isSubmitting ? 'Guardando...' : isEditing ? 'Actualizar' : 'Crear'}
                    </Button>
                </div>
            </div>
        </Modal>
    )
}

// ─── Modal: Crear / Editar Tarifa ─────────────────────────────────────────────

interface TarifaModalProps {
    isOpen: boolean
    onClose: () => void
    onSaved: () => void
    tarifa: TarifaEgresoFijo | null
    catalogos: EgresosFijosCatalogos
}

const TarifaModal = ({ isOpen, onClose, onSaved, tarifa, catalogos }: TarifaModalProps) => {
    const isEditing = !!tarifa
    const [conceptoId, setConceptoId] = useState(tarifa ? String(tarifa.concepto_id) : '')
    const [tramoId, setTramoId] = useState(tarifa ? String(tarifa.tramo_id) : '')
    const [busquedaTramo, setBusquedaTramo] = useState('')
    const [tipoCamionId, setTipoCamionId] = useState(tarifa ? String(tarifa.tipo_camion_id) : '')
    const [modo, setModo] = useState<ModoTarifa>(tarifa?.modo ?? 'FIJO')
    const [valor, setValor] = useState(tarifa != null ? String(Math.round(tarifa.valor)) : '')
    const [estado, setEstado] = useState(tarifa ? tarifa.estado : true)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const tramosFiltrados = useMemo(() => {
        const q = normalizar(busquedaTramo.trim())
        if (!q) return catalogos.tramos
        return catalogos.tramos.filter(
            (t) =>
                String(t.id) === tramoId ||
                normalizar(t.nombre).includes(q) ||
                normalizar(t.tipo).includes(q),
        )
    }, [catalogos.tramos, busquedaTramo, tramoId])

    const tiposDisponibles = useMemo(
        () => catalogos.tipos_camion.filter((tc) => tc.estado || String(tc.id) === tipoCamionId),
        [catalogos.tipos_camion, tipoCamionId],
    )

    const modosDisponibles: ModoTarifa[] = catalogos.modos.length > 0 ? catalogos.modos : ['FIJO', 'POR_TON']

    const handleSave = async () => {
        if (!conceptoId) {
            setError('Debe seleccionar un concepto')
            return
        }
        if (!tramoId) {
            setError('Debe seleccionar un tramo')
            return
        }
        if (!tipoCamionId) {
            setError('Debe seleccionar un tipo de camión')
            return
        }
        const valorNum = Number(valor)
        if (!valor || Number.isNaN(valorNum) || valorNum <= 0) {
            setError('Ingresa un valor mayor a 0')
            return
        }

        try {
            setIsSubmitting(true)
            setError(null)

            const payload = {
                concepto_id: Number(conceptoId),
                tramo_id: Number(tramoId),
                tipo_camion_id: Number(tipoCamionId),
                modo,
                valor: valorNum,
                estado,
            }

            if (isEditing && tarifa) {
                await egresosFijosApi.actualizarTarifa(tarifa.id, payload, true)
                aviso.exito('Tarifa actualizada')
            } else {
                await egresosFijosApi.crearTarifa(payload, true)
                aviso.exito('Tarifa creada')
            }
            onSaved()
        } catch (err: unknown) {
            setError(extraerMensajeError(err, 'Error al guardar la tarifa'))
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={isEditing ? 'Editar tarifa' : 'Nueva tarifa'}
            className="max-w-2xl"
        >
            <div className="mt-3 space-y-4">
                {error && (
                    <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Concepto <span className="text-destructive">*</span>
                        </label>
                        <Select value={conceptoId} onChange={(e) => setConceptoId(e.target.value)}>
                            <option value="">Seleccione un concepto</option>
                            {catalogos.conceptos.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.nombre}
                                </option>
                            ))}
                        </Select>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Tipo de camión <span className="text-destructive">*</span>
                        </label>
                        <Select value={tipoCamionId} onChange={(e) => setTipoCamionId(e.target.value)}>
                            <option value="">Seleccione un tipo de camión</option>
                            {tiposDisponibles.map((tc) => (
                                <option key={tc.id} value={tc.id}>
                                    {tc.nombre} ({formatters.number(tc.peso_ton)} t)
                                </option>
                            ))}
                        </Select>
                    </div>
                </div>

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Tramo <span className="text-destructive">*</span>
                        </label>
                        {busquedaTramo.trim() && (
                            <span className="text-[11px] text-muted-foreground">
                                {tramosFiltrados.length} de {catalogos.tramos.length} tramos
                            </span>
                        )}
                    </div>
                    <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Filtrar tramo por nombre o tipo..."
                            value={busquedaTramo}
                            onChange={(e) => setBusquedaTramo(e.target.value)}
                            className="h-9 pl-9 text-xs"
                            autoComplete="off"
                        />
                    </div>
                    <Select value={tramoId} onChange={(e) => setTramoId(e.target.value)}>
                        <option value="">Seleccione un tramo</option>
                        {tramosFiltrados.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.tipo ? `${t.nombre} — ${t.tipo}` : t.nombre}
                            </option>
                        ))}
                    </Select>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Modo <span className="text-destructive">*</span>
                        </label>
                        <Select value={modo} onChange={(e) => setModo(e.target.value as ModoTarifa)}>
                            {modosDisponibles.map((m) => (
                                <option key={m} value={m}>
                                    {etiquetaModo(m)}
                                </option>
                            ))}
                        </Select>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {modo === 'POR_TON' ? 'Valor por tonelada' : 'Valor'} <span className="text-destructive">*</span>
                        </label>
                        <Input
                            inputMode="numeric"
                            placeholder="$ 0"
                            value={valor ? Number(valor).toLocaleString('es-CO') : ''}
                            onChange={(e) => setValor(soloDigitos(e.target.value))}
                            className="h-10 font-mono tabular-nums"
                            autoComplete="off"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estado</label>
                        <div
                            onClick={() => setEstado((s) => !s)}
                            className={`flex h-10 cursor-pointer select-none items-center justify-center gap-2 rounded-lg border-2 px-3 py-2 transition-all ${
                                estado
                                    ? 'border-green-500/50 bg-green-500/10 text-green-700 dark:text-green-400'
                                    : 'border-destructive/50 bg-destructive/10 text-destructive'
                            }`}
                        >
                            <div className={`h-2.5 w-2.5 rounded-full ${estado ? 'bg-green-500' : 'bg-destructive'}`} />
                            <span className="text-sm font-semibold">{estado ? 'Activo' : 'Inactivo'}</span>
                        </div>
                    </div>
                </div>

                {modo === 'POR_TON' && (
                    <p className="text-xs text-muted-foreground">
                        El valor es en pesos por tonelada y se multiplica por las toneladas registradas en la dispersión.
                    </p>
                )}

                <div className="flex justify-end gap-3 border-t pt-4">
                    <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
                        Cancelar
                    </Button>
                    <Button type="button" onClick={() => void handleSave()} disabled={isSubmitting} className="gap-2">
                        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        {isSubmitting ? 'Guardando...' : isEditing ? 'Actualizar' : 'Guardar'}
                    </Button>
                </div>
            </div>
        </Modal>
    )
}

// ─── Página principal ─────────────────────────────────────────────────────────

/** `tabExterna`: la pestaña la controla la página de maestros de egreso (oculta la barra propia). */
export const MaestroEgresosFijosPage = ({ tabExterna }: { tabExterna?: TabEgresosFijos } = {}) => {
    const queryClient = useQueryClient()
    const { puede, P } = usePermiso()
    const puedeEditar = puede(P.EDITAR_EGRESOS_FIJOS)

    const [tabPropia, setTab] = useState<TabActiva>('tipos')
    const tab = tabExterna ?? tabPropia

    // Filtros por pestaña
    const [busquedaTipos, setBusquedaTipos] = useState('')
    const [busquedaVehiculos, setBusquedaVehiculos] = useState('')
    const [busquedaTarifas, setBusquedaTarifas] = useState('')
    const [filtroTipoCamionTarifa, setFiltroTipoCamionTarifa] = useState('')
    const [filtroConceptoTarifa, setFiltroConceptoTarifa] = useState('')

    // Modales tipos de camión
    const [tipoModalAbierto, setTipoModalAbierto] = useState(false)
    const [editandoTipo, setEditandoTipo] = useState<TipoCamion | null>(null)
    const [eliminandoTipo, setEliminandoTipo] = useState<TipoCamion | null>(null)

    // Guardado por fila en vehículos
    const [guardandoVehiculoCod, setGuardandoVehiculoCod] = useState<number | null>(null)

    // Modales tarifas
    const [tarifaModalAbierto, setTarifaModalAbierto] = useState(false)
    const [editandoTarifa, setEditandoTarifa] = useState<TarifaEgresoFijo | null>(null)
    const [eliminandoTarifa, setEliminandoTarifa] = useState<TarifaEgresoFijo | null>(null)

    // Estado de eliminación compartido
    const [borrando, setBorrando] = useState(false)
    const [errorDelete, setErrorDelete] = useState<string | null>(null)

    const catalogosQuery = useQuery({
        queryKey: [...QUERY_BASE, 'catalogos'],
        queryFn: egresosFijosApi.catalogos,
        staleTime: 60 * 1000,
    })

    const tiposQuery = useQuery({
        queryKey: [...QUERY_BASE, 'tipos-camion'],
        queryFn: egresosFijosApi.listarTiposCamion,
        staleTime: 30 * 1000,
    })

    const vehiculosQuery = useQuery({
        queryKey: [...QUERY_BASE, 'vehiculos'],
        queryFn: egresosFijosApi.listarVehiculos,
        staleTime: 30 * 1000,
    })

    const tarifasQuery = useQuery({
        queryKey: [...QUERY_BASE, 'tarifas'],
        queryFn: egresosFijosApi.listarTarifas,
        staleTime: 30 * 1000,
    })

    const tipos = tiposQuery.data ?? []
    const vehiculos = vehiculosQuery.data ?? []
    const tarifas = tarifasQuery.data ?? []
    const catalogos: EgresosFijosCatalogos = catalogosQuery.data ?? {
        conceptos: [],
        tramos: [],
        tipos_camion: tipos,
        modos: ['FIJO', 'POR_TON'],
    }

    const refrescarTodo = () => {
        void queryClient.invalidateQueries({ queryKey: [...QUERY_BASE] })
        void queryClient.invalidateQueries({ queryKey: ['anticipos-operativos', 'dispersion', 'catalogos'] })
    }

    const tiposFiltrados = useMemo(() => {
        const q = normalizar(busquedaTipos.trim())
        if (!q) return tipos
        return tipos.filter((t) => normalizar(t.nombre).includes(q))
    }, [tipos, busquedaTipos])

    const vehiculosFiltrados = useMemo(() => {
        const q = normalizar(busquedaVehiculos.trim())
        if (!q) return vehiculos
        return vehiculos.filter(
            (v) =>
                normalizar(v.placa).includes(q) ||
                normalizar(v.nombre).includes(q) ||
                normalizar(v.tipo_camion).includes(q),
        )
    }, [vehiculos, busquedaVehiculos])

    const tarifasFiltradas = useMemo(() => {
        const q = normalizar(busquedaTarifas.trim())
        return tarifas.filter((t) => {
            if (filtroTipoCamionTarifa && String(t.tipo_camion_id) !== filtroTipoCamionTarifa) return false
            if (filtroConceptoTarifa && String(t.concepto_id) !== filtroConceptoTarifa) return false
            if (!q) return true
            return (
                normalizar(t.tramo).includes(q) ||
                normalizar(t.tipo_tramo).includes(q) ||
                normalizar(t.tipo_camion).includes(q) ||
                normalizar(t.concepto).includes(q) ||
                normalizar(etiquetaModo(t.modo)).includes(q)
            )
        })
    }, [tarifas, busquedaTarifas, filtroTipoCamionTarifa, filtroConceptoTarifa])

    const handleCambiarTipoVehiculo = async (vehiculo: VehiculoTipoCamion, valor: string) => {
        const nuevoTipoId = valor ? Number(valor) : null
        try {
            setGuardandoVehiculoCod(vehiculo.maquinaria_cod)
            await egresosFijosApi.asignarTipoCamionVehiculo(vehiculo.maquinaria_cod, nuevoTipoId, true)
            aviso.exito(`Tipo de camión actualizado para ${vehiculo.placa || `vehículo #${vehiculo.maquinaria_cod}`}`)
            await queryClient.invalidateQueries({ queryKey: [...QUERY_BASE] })
        } catch (err: unknown) {
            aviso.error(extraerMensajeError(err, 'No se pudo actualizar el tipo de camión'))
        } finally {
            setGuardandoVehiculoCod(null)
        }
    }

    const confirmarEliminarTipo = async () => {
        if (!eliminandoTipo) return
        try {
            setBorrando(true)
            setErrorDelete(null)
            await egresosFijosApi.eliminarTipoCamion(eliminandoTipo.id, true)
            aviso.exito('Tipo de camión eliminado')
            setEliminandoTipo(null)
            refrescarTodo()
        } catch (err: unknown) {
            const msg = extraerMensajeError(err, 'Error al eliminar el tipo de camión')
            setErrorDelete(msg)
            aviso.error(msg)
        } finally {
            setBorrando(false)
        }
    }

    const confirmarEliminarTarifa = async () => {
        if (!eliminandoTarifa) return
        try {
            setBorrando(true)
            setErrorDelete(null)
            await egresosFijosApi.eliminarTarifa(eliminandoTarifa.id, true)
            aviso.exito('Tarifa eliminada')
            setEliminandoTarifa(null)
            refrescarTodo()
        } catch (err: unknown) {
            const msg = extraerMensajeError(err, 'Error al eliminar la tarifa')
            setErrorDelete(msg)
            aviso.error(msg)
        } finally {
            setBorrando(false)
        }
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex h-full min-h-0 flex-col gap-4 p-4 sm:p-6 pt-0 sm:pt-0"
        >
            {/* Selector de pestañas */}
            {!tabExterna && <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
                <Pestanas
                    value={tab}
                    onChange={setTab}
                    items={[
                        { id: 'tipos', etiqueta: 'Tipos de camión', icono: SlidersHorizontal, contador: tipos.length },
                        { id: 'vehiculos', etiqueta: 'Vehículos', icono: Truck, contador: vehiculos.length },
                        { id: 'tarifas', etiqueta: 'Tarifas', icono: Receipt, contador: tarifas.length },
                    ]}
                />
            </div>}

            {/* ─── Pestaña 1: Tipos de camión ─── */}
            {tab === 'tipos' && (
                <>
                    <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
                            <div className="relative flex-1 sm:w-64">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Buscar tipo de camión..."
                                    value={busquedaTipos}
                                    onChange={(e) => setBusquedaTipos(e.target.value)}
                                    className="pl-9"
                                    autoComplete="off"
                                />
                            </div>
                            <BotonExcel nombre="tipos_camion" />
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={refrescarTodo}
                                disabled={tiposQuery.isFetching}
                                title="Actualizar"
                            >
                                <RefreshCw className={`h-4 w-4 ${tiposQuery.isFetching ? 'animate-spin' : ''}`} />
                            </Button>
                            {puedeEditar && (
                                <Button
                                    onClick={() => {
                                        setEditandoTipo(null)
                                        setTipoModalAbierto(true)
                                    }}
                                    className="gap-2 whitespace-nowrap"
                                >
                                    <Plus className="h-4 w-4" />
                                    Nuevo tipo de camión
                                </Button>
                            )}
                        </div>
                        <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                            {tiposFiltrados.length} {tiposFiltrados.length === 1 ? 'tipo' : 'tipos'}
                        </span>
                    </div>

                    <div className="min-h-0 flex-1 overflow-auto rounded-md border">
                        <table className="w-full text-sm">
                            <thead className="sticky top-0 z-10 bg-card">
                                <tr className="border-b bg-muted/50">
                                    <th className="h-11 px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nombre</th>
                                    <th className="h-11 px-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">Peso (ton)</th>
                                    <th className="h-11 px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Redondea</th>
                                    <th className="h-11 px-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">Vehículos</th>
                                    <th className="h-11 px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estado</th>
                                    <th className="h-11 px-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tiposQuery.isLoading ? (
                                    <tr>
                                        <td colSpan={6} className="h-32 text-center">
                                            <Cargando compacto texto="Cargando tipos de camión" />
                                        </td>
                                    </tr>
                                ) : tiposFiltrados.length > 0 ? (
                                    tiposFiltrados.map((t) => (
                                        <tr key={t.id} className="border-b transition-colors hover:bg-muted/40">
                                            <td className="px-4 py-3.5 font-medium">{t.nombre}</td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold text-primary">
                                                {formatters.number(t.peso_ton)} t
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span
                                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                        t.redondear ? badgeClass('blue') : 'bg-muted text-muted-foreground'
                                                    }`}
                                                >
                                                    {t.redondear ? 'Sí' : 'No'}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono">
                                                {t.vehiculos}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span
                                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badgeClass(t.estado ? 'green' : 'red')}`}
                                                >
                                                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                                    {t.estado ? 'Activo' : 'Inactivo'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <div className="flex justify-end gap-1">
                                                    {puedeEditar ? (
                                                        <>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => {
                                                                    setEditandoTipo(t)
                                                                    setTipoModalAbierto(true)
                                                                }}
                                                                className="h-8 w-8 border border-primary/20 p-0 text-primary hover:bg-primary/10"
                                                                title="Editar"
                                                            >
                                                                <Edit className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => {
                                                                    setEliminandoTipo(t)
                                                                    setErrorDelete(null)
                                                                }}
                                                                className="h-8 w-8 border border-destructive/20 p-0 text-destructive hover:bg-destructive/10"
                                                                title="Eliminar"
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground">—</span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={6} className="h-24 text-center text-muted-foreground">
                                            No se encontraron tipos de camión.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* ─── Pestaña 2: Vehículos ─── */}
            {tab === 'vehiculos' && (
                <>
                    <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
                            <div className="relative flex-1 sm:w-72">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Buscar por placa..."
                                    value={busquedaVehiculos}
                                    onChange={(e) => setBusquedaVehiculos(e.target.value)}
                                    className="pl-9"
                                    autoComplete="off"
                                />
                            </div>
                            <BotonExcel nombre="vehiculos_egresos_fijos" />
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={refrescarTodo}
                                disabled={vehiculosQuery.isFetching}
                                title="Actualizar"
                            >
                                <RefreshCw className={`h-4 w-4 ${vehiculosQuery.isFetching ? 'animate-spin' : ''}`} />
                            </Button>
                        </div>
                        <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                            {vehiculosFiltrados.length} {vehiculosFiltrados.length === 1 ? 'vehículo' : 'vehículos'}
                        </span>
                    </div>

                    <div className="min-h-0 flex-1 overflow-auto rounded-md border">
                        <table className="w-full text-sm">
                            <thead className="sticky top-0 z-10 bg-card">
                                <tr className="border-b bg-muted/50">
                                    <th className="h-11 px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Placa</th>
                                    <th className="h-11 px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Vehículo</th>
                                    <th className="h-11 px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tipo de camión</th>
                                    <th className="h-11 px-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">Peso (ton)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {vehiculosQuery.isLoading ? (
                                    <tr>
                                        <td colSpan={4} className="h-32 text-center">
                                            <Cargando compacto texto="Cargando vehículos" />
                                        </td>
                                    </tr>
                                ) : vehiculosFiltrados.length > 0 ? (
                                    vehiculosFiltrados.map((v) => {
                                        const guardando = guardandoVehiculoCod === v.maquinaria_cod
                                        const opcionesTipos = tipos.filter(
                                            (tc) => tc.estado || tc.id === v.tipo_camion_id,
                                        )
                                        return (
                                            <tr key={v.maquinaria_cod} className="border-b transition-colors hover:bg-muted/40">
                                                <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-primary">
                                                    {v.placa || 'Sin placa'}
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">{v.nombre || '—'}</td>
                                                <td className="px-4 py-2.5">
                                                    <div className="flex max-w-xs items-center gap-2">
                                                        <div className="flex-1">
                                                            <Select
                                                                value={v.tipo_camion_id != null ? String(v.tipo_camion_id) : ''}
                                                                onChange={(e) => void handleCambiarTipoVehiculo(v, e.target.value)}
                                                                disabled={!puedeEditar || guardando}
                                                                className="h-9 text-xs"
                                                                aria-label={`Tipo de camión para ${v.placa || v.maquinaria_cod}`}
                                                            >
                                                                <option value="">Sin tipo</option>
                                                                {opcionesTipos.map((tc) => (
                                                                    <option key={tc.id} value={tc.id}>
                                                                        {tc.nombre} ({formatters.number(tc.peso_ton)} t)
                                                                    </option>
                                                                ))}
                                                            </Select>
                                                        </div>
                                                        {guardando && (
                                                            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-muted-foreground">
                                                    {v.peso_ton != null ? `${formatters.number(v.peso_ton)} t` : '—'}
                                                </td>
                                            </tr>
                                        )
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={4} className="h-24 text-center text-muted-foreground">
                                            No se encontraron vehículos.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* ─── Pestaña 3: Tarifas ─── */}
            {tab === 'tarifas' && (
                <>
                    <div className="flex shrink-0 items-start gap-2.5 rounded-lg border border-primary/20 bg-primary/5 px-4 py-2.5 text-xs text-foreground">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span>
                            Al dispersar, estos valores se cargan solos en la legalización del conductor según el tramo, el tipo de camión de la placa y las toneladas. El conductor no los puede cambiar.
                        </span>
                    </div>

                    <div className="flex shrink-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto">
                            <div className="relative flex-1 sm:w-64 sm:flex-none">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Buscar tramo, concepto o camión..."
                                    value={busquedaTarifas}
                                    onChange={(e) => setBusquedaTarifas(e.target.value)}
                                    className="pl-9"
                                    autoComplete="off"
                                />
                            </div>
                            <div className="w-44">
                                <Select
                                    value={filtroTipoCamionTarifa}
                                    onChange={(e) => setFiltroTipoCamionTarifa(e.target.value)}
                                    className="h-10 text-xs"
                                    aria-label="Filtrar por tipo de camión"
                                >
                                    <option value="">Todos los camiones</option>
                                    {tipos.map((tc) => (
                                        <option key={tc.id} value={tc.id}>
                                            {tc.nombre}
                                        </option>
                                    ))}
                                </Select>
                            </div>
                            <div className="w-44">
                                <Select
                                    value={filtroConceptoTarifa}
                                    onChange={(e) => setFiltroConceptoTarifa(e.target.value)}
                                    className="h-10 text-xs"
                                    aria-label="Filtrar por concepto"
                                >
                                    <option value="">Todos los conceptos</option>
                                    {catalogos.conceptos.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.nombre}
                                        </option>
                                    ))}
                                </Select>
                            </div>
                            <BotonExcel nombre="tarifas_egresos_fijos" />
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={refrescarTodo}
                                disabled={tarifasQuery.isFetching}
                                title="Actualizar"
                            >
                                <RefreshCw className={`h-4 w-4 ${tarifasQuery.isFetching ? 'animate-spin' : ''}`} />
                            </Button>
                            {puedeEditar && (
                                <Button
                                    onClick={() => {
                                        setEditandoTarifa(null)
                                        setTarifaModalAbierto(true)
                                    }}
                                    className="gap-2 whitespace-nowrap"
                                >
                                    <Plus className="h-4 w-4" />
                                    Nueva tarifa
                                </Button>
                            )}
                        </div>
                        <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                            {tarifasFiltradas.length} {tarifasFiltradas.length === 1 ? 'tarifa' : 'tarifas'}
                        </span>
                    </div>

                    <div className="min-h-0 flex-1 overflow-auto rounded-md border">
                        <table className="w-full text-sm">
                            <thead className="sticky top-0 z-10 bg-card">
                                <tr className="border-b bg-muted/50">
                                    <th className="h-11 whitespace-nowrap px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tramo</th>
                                    <th className="h-11 whitespace-nowrap px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tipo de tramo</th>
                                    <th className="h-11 whitespace-nowrap px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tipo de camión</th>
                                    <th className="h-11 whitespace-nowrap px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Concepto</th>
                                    <th className="h-11 whitespace-nowrap px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Modo</th>
                                    <th className="h-11 whitespace-nowrap px-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">Valor</th>
                                    <th className="h-11 whitespace-nowrap px-4 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estado</th>
                                    <th className="h-11 whitespace-nowrap px-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tarifasQuery.isLoading ? (
                                    <tr>
                                        <td colSpan={8} className="h-32 text-center">
                                            <Cargando compacto texto="Cargando tarifas" />
                                        </td>
                                    </tr>
                                ) : tarifasFiltradas.length > 0 ? (
                                    tarifasFiltradas.map((t) => (
                                        <tr key={t.id} className="border-b transition-colors hover:bg-muted/40">
                                            <td className="px-4 py-3.5 font-medium">{t.tramo}</td>
                                            <td className="px-4 py-3.5 text-muted-foreground">{t.tipo_tramo || '—'}</td>
                                            <td className="whitespace-nowrap px-4 py-3.5">
                                                <span className="font-medium">{t.tipo_camion}</span>
                                                <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                                                    ({formatters.number(t.peso_ton)} t)
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5">{t.concepto}</td>
                                            <td className="whitespace-nowrap px-4 py-3.5">
                                                <span
                                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass(
                                                        t.modo === 'POR_TON' ? 'amber' : 'blue',
                                                    )}`}
                                                >
                                                    {etiquetaModo(t.modo)}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-primary">
                                                {formatters.currency(t.valor)}
                                                {t.modo === 'POR_TON' && (
                                                    <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">
                                                        / ton
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span
                                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badgeClass(t.estado ? 'green' : 'red')}`}
                                                >
                                                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                                    {t.estado ? 'Activo' : 'Inactivo'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <div className="flex justify-end gap-1">
                                                    {puedeEditar ? (
                                                        <>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => {
                                                                    setEditandoTarifa(t)
                                                                    setTarifaModalAbierto(true)
                                                                }}
                                                                className="h-8 w-8 border border-primary/20 p-0 text-primary hover:bg-primary/10"
                                                                title="Editar"
                                                            >
                                                                <Edit className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => {
                                                                    setEliminandoTarifa(t)
                                                                    setErrorDelete(null)
                                                                }}
                                                                className="h-8 w-8 border border-destructive/20 p-0 text-destructive hover:bg-destructive/10"
                                                                title="Eliminar"
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground">—</span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={8} className="h-24 text-center text-muted-foreground">
                                            No se encontraron tarifas configuradas.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* Modal crear/editar tipo de camión */}
            {tipoModalAbierto && (
                <TipoCamionModal
                    isOpen={tipoModalAbierto}
                    onClose={() => {
                        setTipoModalAbierto(false)
                        setEditandoTipo(null)
                    }}
                    onSaved={() => {
                        setTipoModalAbierto(false)
                        setEditandoTipo(null)
                        refrescarTodo()
                    }}
                    tipo={editandoTipo}
                />
            )}

            {/* Modal crear/editar tarifa */}
            {tarifaModalAbierto && (
                <TarifaModal
                    isOpen={tarifaModalAbierto}
                    onClose={() => {
                        setTarifaModalAbierto(false)
                        setEditandoTarifa(null)
                    }}
                    onSaved={() => {
                        setTarifaModalAbierto(false)
                        setEditandoTarifa(null)
                        refrescarTodo()
                    }}
                    tarifa={editandoTarifa}
                    catalogos={catalogos}
                />
            )}

            {/* Modal confirmar eliminación: Tipo de camión */}
            <Modal
                isOpen={!!eliminandoTipo}
                onClose={() => {
                    if (!borrando) {
                        setEliminandoTipo(null)
                        setErrorDelete(null)
                    }
                }}
                title=""
                className="max-w-md"
            >
                <div className="flex flex-col items-center py-4 text-center">
                    <div className="relative mb-6">
                        <div className="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-red-200 bg-gradient-to-br from-red-50 to-red-100 dark:border-red-800 dark:from-red-950/50 dark:to-red-900/30">
                            <AlertTriangle className="h-10 w-10 text-destructive" />
                        </div>
                    </div>

                    <h3 className="mb-2 text-xl font-bold text-foreground">¿Eliminar este tipo de camión?</h3>
                    <p className="mb-5 max-w-sm text-muted-foreground">
                        Estás a punto de eliminar permanentemente el tipo de camión:
                    </p>

                    <div className="mb-6 w-full max-w-sm rounded-xl border border-border bg-muted/50 px-5 py-4">
                        <p className="text-lg font-semibold text-foreground">{eliminandoTipo?.nombre}</p>
                        {eliminandoTipo && (
                            <p className="mt-1 font-mono text-sm text-muted-foreground">
                                {formatters.number(eliminandoTipo.peso_ton)} t · {eliminandoTipo.vehiculos}{' '}
                                {eliminandoTipo.vehiculos === 1 ? 'vehículo' : 'vehículos'}
                            </p>
                        )}
                    </div>

                    <p className="mb-6 text-xs text-red-500/80 dark:text-red-400/80">
                        Esta acción no se puede deshacer.
                    </p>

                    {errorDelete && (
                        <div className="mb-4 w-full max-w-sm rounded-lg border border-red-200 bg-red-50 px-4 py-3 dark:border-red-800 dark:bg-red-950/30">
                            <p className="text-sm font-medium text-red-600 dark:text-red-400">{errorDelete}</p>
                        </div>
                    )}

                    <div className="flex w-full max-w-sm gap-3">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setEliminandoTipo(null)
                                setErrorDelete(null)
                            }}
                            disabled={borrando}
                            className="h-11 flex-1"
                        >
                            Cancelar
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={() => void confirmarEliminarTipo()}
                            disabled={borrando}
                            className="h-11 flex-1 gap-2"
                        >
                            {borrando ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Eliminando...
                                </>
                            ) : (
                                <>
                                    <Trash2 className="h-4 w-4" />
                                    Sí, eliminar
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Modal confirmar eliminación: Tarifa */}
            <Modal
                isOpen={!!eliminandoTarifa}
                onClose={() => {
                    if (!borrando) {
                        setEliminandoTarifa(null)
                        setErrorDelete(null)
                    }
                }}
                title=""
                className="max-w-md"
            >
                <div className="flex flex-col items-center py-4 text-center">
                    <div className="relative mb-6">
                        <div className="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-red-200 bg-gradient-to-br from-red-50 to-red-100 dark:border-red-800 dark:from-red-950/50 dark:to-red-900/30">
                            <AlertTriangle className="h-10 w-10 text-destructive" />
                        </div>
                    </div>

                    <h3 className="mb-2 text-xl font-bold text-foreground">¿Eliminar esta tarifa?</h3>
                    <p className="mb-5 max-w-sm text-muted-foreground">
                        Estás a punto de eliminar permanentemente la tarifa:
                    </p>

                    <div className="mb-6 w-full max-w-sm rounded-xl border border-border bg-muted/50 px-5 py-4">
                        <p className="text-lg font-semibold text-foreground">{eliminandoTarifa?.concepto}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {eliminandoTarifa?.tramo} · {eliminandoTarifa?.tipo_camion}
                        </p>
                        {eliminandoTarifa && (
                            <p className="mt-1 font-mono text-sm font-semibold text-primary">
                                {formatters.currency(eliminandoTarifa.valor)} ({etiquetaModo(eliminandoTarifa.modo)})
                            </p>
                        )}
                    </div>

                    <p className="mb-6 text-xs text-red-500/80 dark:text-red-400/80">
                        Esta acción no se puede deshacer.
                    </p>

                    {errorDelete && (
                        <div className="mb-4 w-full max-w-sm rounded-lg border border-red-200 bg-red-50 px-4 py-3 dark:border-red-800 dark:bg-red-950/30">
                            <p className="text-sm font-medium text-red-600 dark:text-red-400">{errorDelete}</p>
                        </div>
                    )}

                    <div className="flex w-full max-w-sm gap-3">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setEliminandoTarifa(null)
                                setErrorDelete(null)
                            }}
                            disabled={borrando}
                            className="h-11 flex-1"
                        >
                            Cancelar
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={() => void confirmarEliminarTarifa()}
                            disabled={borrando}
                            className="h-11 flex-1 gap-2"
                        >
                            {borrando ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Eliminando...
                                </>
                            ) : (
                                <>
                                    <Trash2 className="h-4 w-4" />
                                    Sí, eliminar
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            </Modal>
        </motion.div>
    )
}
