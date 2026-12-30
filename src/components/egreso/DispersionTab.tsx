import { useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, Check, ChevronRight, Edit2, Hash, ListChecks, Loader2, Plus, Send, Trash2, Truck, Users, X } from 'lucide-react'
import { BuscadorPlaca } from './BuscadorPlaca'
import { MantenimientoPorLegalizar } from './MantenimientoPorLegalizar'
import { TrazabilidadEgreso } from './TrazabilidadEgreso'
import { anticiposOperativosApi } from '@/api/anticiposOperativos'
import type { DispersionItemPayload, EgresoDispersable, PesoConductor } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { FechaInput } from '@/components/ui/fecha-input'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { Pestanas } from '@/components/ui/pestanas'
import { aviso } from '@/store/avisosStore'
import { formatters } from '@/utils/formatters'

// Dispersión de los egresos desembolsados de un solicitante: quien recibió el dinero lo reparte entre conductores
// (formulario adaptado del anticipo de Vehiman). Cada conductor legaliza después su parte desde la app.

/** Gasto de mantenimiento (igual que en Vehiman): componente, proveedor, vehículo y valor. */
interface GastoFila {
    componenteId: string
    subcomponenteId: string
    terceroId: string
    vehiculoId: string
    valor: string
    detalle: string
    observacion: string
}
const gastoVacio = (): GastoFila => ({ componenteId: '', subcomponenteId: '', terceroId: '', vehiculoId: '', valor: '', detalle: '', observacion: '' })

interface Fila {
    gastos: GastoFila[]
    clave: number
    conductorId: string
    vehiculoId: string
    tramoId: string
    tipoTramoId: string
    salida: string
    llegada: string
    toneladas: string
    valor: string
}

const hoyIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const horaAhora = () => new Date().toTimeString().slice(0, 5)
let contador = 0
const filaVacia = (): Fila => ({
    clave: ++contador,
    gastos: [],
    conductorId: '',
    vehiculoId: '',
    tramoId: '',
    tipoTramoId: '',
    salida: hoyIso(),
    llegada: '',
    toneladas: '',
    valor: '',
})
const soloDigitos = (v: string) => v.replace(/\D/g, '')
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
/** «2026-12-21» → «21 dic 2026» (sin pasar por Date para no correr el día por la zona horaria). */
const fechaAnticipo = (iso?: string | null) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
    return m ? `${Number(m[3])} ${MESES[Number(m[2]) - 1]} ${m[1]}` : ''
}
interface GrupoEgresos {
    clave: string
    solicitante: string
    egresos: EgresoDispersable[]
    disponible: number
}

const Campo = ({ etiqueta, opcional, children }: { etiqueta: string; opcional?: boolean; children: React.ReactNode }) => (
    <label className="flex min-w-0 flex-col gap-1.5">
        <span className="text-xs font-semibold text-foreground">
            {etiqueta} {opcional && <span className="font-normal text-muted-foreground">opcional</span>}
        </span>
        {children}
    </label>
)

export const DispersionTab = () => {
    const queryClient = useQueryClient()
    const egresos = useQuery({
        queryKey: ['anticipos-operativos', 'dispersion', 'egresos'],
        queryFn: anticiposOperativosApi.egresosDispersables,
        staleTime: 30 * 1000,
    })
    const catalogos = useQuery({
        queryKey: ['anticipos-operativos', 'dispersion', 'catalogos'],
        queryFn: anticiposOperativosApi.dispersionCatalogos,
        staleTime: 5 * 60 * 1000,
    })

    // Selección múltiple de egresos (2, 3, 4…). En modo «devueltos» solo cuenta el sobrante que ya volvió de cada egreso.
    const [seleccion, setSeleccion] = useState<Set<number>>(new Set())
    const [modoDevueltos, setModoDevueltos] = useState(false)
    // Transporte (conductor + vehículo + tramo) o Mantenimiento (como en Vehiman: solo empleado y valor).
    const [tipoAnticipo, setTipoAnticipo] = useState<'TRANSPORTE' | 'MANTENIMIENTO'>('TRANSPORTE')
    const esMtto = tipoAnticipo === 'MANTENIMIENTO'
    const quien = esMtto ? 'empleado' : 'conductor'
    const quienes = esMtto ? 'empleados' : 'conductores'
    const [fecha, setFecha] = useState(hoyIso)
    const [hora, setHora] = useState(horaAhora)
    const [borrador, setBorrador] = useState<Fila>(filaVacia)
    const [editandoClave, setEditandoClave] = useState<number | null>(null)
    const [filas, setFilas] = useState<Fila[]>([])
    const [errorForm, setErrorForm] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [enviando, setEnviando] = useState(false)
    const [pesoCarga, setPesoCarga] = useState<PesoConductor | null>(null)
    const [cargandoPeso, setCargandoPeso] = useState(false)
    const toneladasManualRef = useRef(false)
    const pesoReqRef = useRef(0)

    const toneladasBorrador = Number(borrador.toneladas.replace(',', '.')) || null
    const estimacion = useQuery({
        queryKey: ['anticipos-operativos', 'dispersion', 'estimar-fijos', borrador.tramoId, borrador.vehiculoId, toneladasBorrador],
        queryFn: () => anticiposOperativosApi.estimarFijos(Number(borrador.tramoId), Number(borrador.vehiculoId), toneladasBorrador),
        enabled: !!borrador.tramoId && !!borrador.vehiculoId,
        staleTime: 60 * 1000,
    })

    const opcionesTramos = useMemo(
        () => (catalogos.data?.tramos ?? []).map((t) => ({ value: String(t.id), label: t.nombre })),
        [catalogos.data?.tramos]
    )

    // Lo que se puede dispersar de un egreso según el modo: todo el disponible, o solo lo que ya devolvieron.
    const montoDe = (e: EgresoDispersable) =>
        modoDevueltos ? Math.max(0, Math.min(e.disponible, e.sobrante_devuelto ?? 0)) : e.disponible
    const opciones = useMemo(
        () =>
            (egresos.data ?? [])
                .filter((e) => e.estado === 'DESEMBOLSADO' && e.disponible > 0)
                .filter((e) => !modoDevueltos || (e.sobrante_devuelto ?? 0) > 0)
                .sort((a, b) => a.id - b.id),
        [egresos.data, modoDevueltos]
    )
    const totalDevuelto = useMemo(
        () => (egresos.data ?? []).filter((e) => e.estado === 'DESEMBOLSADO').reduce((s, e) => s + Math.max(0, Math.min(e.disponible, e.sobrante_devuelto ?? 0)), 0),
        [egresos.data]
    )
    const grupo = useMemo<GrupoEgresos | undefined>(() => {
        const elegidos = opciones.filter((e) => seleccion.has(e.id)).map((e) => ({ ...e, disponible: montoDe(e) }))
        if (elegidos.length === 0) return undefined
        return {
            clave: elegidos.map((e) => e.id).join('+'),
            solicitante: [...new Set(elegidos.map((e) => e.solicitante?.trim() || 'Sin solicitante'))].join(', '),
            egresos: elegidos,
            disponible: elegidos.reduce((t, e) => t + e.disponible, 0),
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [opciones, seleccion, modoDevueltos])
    const alternarSeleccion = (id: number) => {
        setError(null)
        setSeleccion((prev) => {
            const n = new Set(prev)
            if (n.has(id)) n.delete(id)
            else n.add(id)
            return n
        })
    }
    // Tablero de dispersiones hechas: permanece agrupado por egreso.
    const [tableroAbiertos, setTableroAbiertos] = useState<Set<number>>(new Set())
    const conDispersiones = useMemo(() => (egresos.data ?? []).filter((e) => e.dispersado > 0), [egresos.data])
    const tableroAbierto = (id: number) => tableroAbiertos.has(id) || !!grupo?.egresos.some((e) => e.id === id)
    const alternarTablero = (id: number) =>
        setTableroAbiertos((prev) => {
            const s = new Set(prev)
            if (tableroAbierto(id)) {
                s.delete(id)
                if (seleccion.has(id)) alternarSeleccion(id)
            } else s.add(id)
            return s
        })
    const total = useMemo(() => filas.reduce((s, f) => s + (Number(f.valor) || 0), 0), [filas])
    const restante = (grupo?.disponible ?? 0) - total

    const cambiarBorrador = (cambio: Partial<Fila>) => {
        setErrorForm(null)
        setBorrador((prev) => ({ ...prev, ...cambio }))
    }

    const redondeaVehiculo = (vehiculoId: string) => {
        const veh = catalogos.data?.vehiculos.find((v) => String(v.id) === vehiculoId)
        return veh ? veh.redondear !== false : true
    }

    const cargarPeso = async (conductorId: string, vehiculoId: string) => {
        const reqId = ++pesoReqRef.current
        if (!conductorId) {
            setPesoCarga(null)
            setCargandoPeso(false)
            return
        }
        setCargandoPeso(true)
        try {
            const data = await anticiposOperativosApi.pesoConductor(Number(conductorId))
            if (pesoReqRef.current !== reqId) return
            setPesoCarga(data)
            if (!toneladasManualRef.current) {
                const valor =
                    data.kg != null && data.kg > 0 && data.toneladas != null
                        ? String(redondeaVehiculo(vehiculoId) ? Math.ceil(data.toneladas) : data.toneladas)
                        : ''
                setBorrador((prev) => ({ ...prev, toneladas: valor }))
            }
        } catch {
            if (pesoReqRef.current !== reqId) return
            setPesoCarga({ kg: null, toneladas: null, facturas: [] })
        } finally {
            if (pesoReqRef.current === reqId) setCargandoPeso(false)
        }
    }

    const limpiarPeso = () => {
        pesoReqRef.current++
        toneladasManualRef.current = false
        setPesoCarga(null)
        setCargandoPeso(false)
    }

    const elegirConductor = (conductorId: string) => {
        const c = catalogos.data?.conductores.find((x) => String(x.id) === conductorId)
        const nuevoVehiculoId = c?.maquinaria_cod ? String(c.maquinaria_cod) : borrador.vehiculoId
        toneladasManualRef.current = false
        setPesoCarga(null)
        cambiarBorrador({
            conductorId,
            ...(c?.maquinaria_cod ? { vehiculoId: String(c.maquinaria_cod) } : {}),
            toneladas: '',
        })
        void cargarPeso(conductorId, nuevoVehiculoId)
    }

    const elegirVehiculo = (vehiculoId: string) => {
        cambiarBorrador({ vehiculoId })
        if (borrador.conductorId) {
            void cargarPeso(borrador.conductorId, vehiculoId)
        }
    }

    const editarToneladas = (toneladas: string) => {
        toneladasManualRef.current = true
        cambiarBorrador({ toneladas })
    }

    const cambiarTipoAnticipo = (nuevo: 'TRANSPORTE' | 'MANTENIMIENTO') => {
        if (nuevo === tipoAnticipo) return
        if (filas.length > 0 && !window.confirm('Cambiar el tipo vacía el listado actual. ¿Continuar?')) return
        setTipoAnticipo(nuevo)
        setFilas([])
        setError(null)
        cancelarEdicion()
    }

    const cambiarGasto = (i: number, cambio: Partial<GastoFila>) => {
        setErrorForm(null)
        setBorrador((prev) => ({ ...prev, gastos: prev.gastos.map((g, j) => (j === i ? { ...g, ...cambio } : g)) }))
    }
    const agregarGasto = () => setBorrador((prev) => (prev.gastos.length >= 100 ? prev : { ...prev, gastos: [...prev.gastos, gastoVacio()] }))
    const quitarGasto = (i: number) => setBorrador((prev) => ({ ...prev, gastos: prev.gastos.filter((_, j) => j !== i) }))
    const totalGastosBorrador = borrador.gastos.reduce((t, g) => t + (Number(g.valor) || 0), 0)

    const elegirTramo = (tramoId: string) => {
        const t = catalogos.data?.tramos.find((x) => String(x.id) === tramoId)
        cambiarBorrador({ tramoId, tipoTramoId: t?.tipo_id ? String(t.tipo_id) : '' })
    }

    const agregarOActualizar = () => {
        setErrorForm(null)
        setError(null)
        const cat = catalogos.data
        const veh = cat?.vehiculos.find((v) => String(v.id) === borrador.vehiculoId)
        if (!borrador.conductorId) return setErrorForm(`Elija el ${quien}`)
        if (!esMtto) {
            if (!veh) return setErrorForm('Elija el vehículo')
            if (!borrador.tramoId) return setErrorForm('Elija el tramo')
            if (!borrador.salida) return setErrorForm('Indique la fecha de salida')
        }
        if (!(Number(borrador.valor) > 0)) return setErrorForm('Indique el valor a dispersar')
        if (esMtto) {
            for (const [i, g] of borrador.gastos.entries()) {
                if (!g.componenteId) return setErrorForm(`Gasto ${i + 1}: elija el componente`)
                if (!g.terceroId) return setErrorForm(`Gasto ${i + 1}: elija el proveedor`)
                if (!g.vehiculoId) return setErrorForm(`Gasto ${i + 1}: elija el vehículo`)
                if (!(Number(g.valor) > 0)) return setErrorForm(`Gasto ${i + 1}: indique el valor`)
            }
            if (totalGastosBorrador > Number(borrador.valor)) return setErrorForm('Los gastos superan el valor del anticipo')
        }

        if (editandoClave != null) {
            setFilas((prev) => prev.map((f) => (f.clave === editandoClave ? { ...borrador, clave: editandoClave } : f)))
            setEditandoClave(null)
        } else {
            if (filas.length >= 50) return setErrorForm(`Máximo 50 ${quienes} por dispersión`)
            setFilas((prev) => [...prev, { ...borrador, clave: ++contador }])
        }
        // Al agregar (no al editar) se conserva el viaje: el siguiente conductor casi siempre va al mismo tramo.
        setBorrador(
            editandoClave == null && !esMtto
                ? { ...filaVacia(), tramoId: borrador.tramoId, tipoTramoId: borrador.tipoTramoId, salida: borrador.salida, llegada: borrador.llegada }
                : filaVacia()
        )
        limpiarPeso()
    }

    const iniciarEdicion = (fila: Fila) => {
        setErrorForm(null)
        setEditandoClave(fila.clave)
        toneladasManualRef.current = true
        setPesoCarga(null)
        setBorrador({ ...fila })
        if (fila.conductorId) {
            void cargarPeso(fila.conductorId, fila.vehiculoId)
        }
    }

    const cancelarEdicion = () => {
        setErrorForm(null)
        setEditandoClave(null)
        setBorrador(filaVacia())
        limpiarPeso()
    }

    const quitarFila = (clave: number) => {
        setFilas((prev) => prev.filter((x) => x.clave !== clave))
        if (editandoClave === clave) cancelarEdicion()
    }

    const dispersar = async () => {
        setError(null)
        if (!grupo) return setError('Marque al menos un egreso para dispersar')
        if (filas.length === 0) return setError(`Agregue al menos un ${quien} al listado`)
        if (restante < 0) return setError('El total supera lo disponible del solicitante')

        const items: DispersionItemPayload[] = []
        for (const [i, f] of filas.entries()) {
            if (esMtto) {
                items.push({
                    usuario_id: Number(f.conductorId),
                    valor: Number(f.valor),
                    gastos: f.gastos.map((g) => ({
                        componente_id: Number(g.componenteId),
                        subcomponente_id: g.subcomponenteId ? Number(g.subcomponenteId) : null,
                        tercero_id: Number(g.terceroId),
                        maquinaria_cod: Number(g.vehiculoId),
                        valor: Number(g.valor),
                        detalle: g.detalle || null,
                        observacion: g.observacion || null,
                    })),
                })
                continue
            }
            const veh = catalogos.data?.vehiculos.find((v) => String(v.id) === f.vehiculoId)
            if (!veh) return setError(`Conductor ${i + 1}: vehículo inválido`)
            items.push({
                usuario_id: Number(f.conductorId),
                maquinaria_cod: veh.id,
                placa: veh.placa,
                tramo_id: Number(f.tramoId),
                tipo_tramo_id: f.tipoTramoId ? Number(f.tipoTramoId) : null,
                fecha_salida: f.salida,
                fecha_llegada: f.llegada || null,
                toneladas: f.toneladas ? Number(f.toneladas.replace(',', '.')) : null,
                valor: Number(f.valor),
            })
        }

        const planes = grupo.egresos.map((egreso) => ({ egreso, items: [] as DispersionItemPayload[], pendientes: [] as Fila[] }))
        let indice = 0
        let disponibleCentavos = Math.round(planes[0].egreso.disponible * 100)
        for (const [i, item] of items.entries()) {
            let valorCentavos = Math.round(item.valor * 100)
            let toneladasRestantes = item.toneladas
            let gastosPorEnviar = item.gastos // si el anticipo se parte entre egresos, los gastos van solo en la primera parte
            while (valorCentavos > 0) {
                while (disponibleCentavos <= 0 && indice < planes.length - 1) {
                    indice++
                    disponibleCentavos = Math.round(planes[indice].egreso.disponible * 100)
                }
                if (disponibleCentavos <= 0) return setError('El total supera lo disponible del solicitante')
                const parteCentavos = Math.min(valorCentavos, disponibleCentavos)
                const toneladas = toneladasRestantes == null ? null : parteCentavos === valorCentavos
                    ? toneladasRestantes
                    : Number((toneladasRestantes * parteCentavos / valorCentavos).toFixed(3))
                const parte = { ...item, valor: parteCentavos / 100, toneladas, gastos: gastosPorEnviar }
                gastosPorEnviar = undefined
                planes[indice].items.push(parte)
                planes[indice].pendientes.push({
                    ...filas[i],
                    clave: ++contador,
                    valor: String(parte.valor),
                    toneladas: toneladas == null ? '' : String(toneladas),
                })
                valorCentavos -= parteCentavos
                disponibleCentavos -= parteCentavos
                if (toneladasRestantes != null && toneladas != null) {
                    toneladasRestantes = Number((toneladasRestantes - toneladas).toFixed(3))
                }
            }
        }

        const conItems = planes.filter((plan) => plan.items.length > 0)
        const enviados: string[] = []
        setEnviando(true)
        try {
            for (const plan of conItems) {
                try {
                    await anticiposOperativosApi.dispersar(plan.egreso.id, { tipo: tipoAnticipo, fecha, hora, items: plan.items })
                    enviados.push(plan.egreso.numero_anticipo)
                } catch (err: unknown) {
                    if (enviados.length > 0) {
                        setFilas(conItems.slice(enviados.length).flatMap((pendiente) => pendiente.pendientes))
                        cancelarEdicion()
                    }
                    const respuesta = (err as { response?: { data?: { message?: string } } }).response
                    const detalle = respuesta?.data?.message || 'No se pudo dispersar'
                    const pendientes = conItems.slice(enviados.length).map((pendiente) => pendiente.egreso.numero_anticipo)
                    setError(enviados.length > 0
                        ? `Sí quedaron dispersados: ${enviados.join(', ')}. Falló ${plan.egreso.numero_anticipo}: ${detalle}. Pendientes: ${pendientes.join(', ')}. Revisa el saldo antes de reintentar.`
                        : `Falló ${plan.egreso.numero_anticipo}: ${detalle}. Pendientes: ${pendientes.join(', ')}.`)
                    return
                }
            }
            aviso.exito(`Dispersados ${formatters.currency(total)} entre ${filas.length} ${filas.length === 1 ? quien : quienes}`)
            setFilas([])
            cancelarEdicion()
        } finally {
            await queryClient.invalidateQueries({ queryKey: ['anticipos-operativos'] })
            setEnviando(false)
        }
    }

    if (egresos.isLoading || catalogos.isLoading) {
        return (
            <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" /> Cargando dispersión…
            </div>
        )
    }
    if (egresos.error || catalogos.error) {
        return (
            <div className="modal-alert-error flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" /> No se pudo cargar el formulario de dispersión (¿tiene el permiso DISPERSAR_EGRESO?).
            </div>
        )
    }

    const cat = catalogos.data!
    const personas = esMtto ? cat.empleados : cat.conductores
    const sinTerceroBorrador = personas.find((c) => String(c.id) === borrador.conductorId)?.tiene_tercero_siesa === false
    const redondeaBorrador = redondeaVehiculo(borrador.vehiculoId)

    return (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            {/* ── Columna izquierda: Formulario ── */}
            <div className="space-y-4 lg:col-span-5">
                <section className="nu-card space-y-4 p-5">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-bold text-foreground">Anticipo</h2>
                        <Pestanas
                            tamano="sm"
                            value={tipoAnticipo}
                            onChange={(v) => cambiarTipoAnticipo(v as 'TRANSPORTE' | 'MANTENIMIENTO')}
                            items={[
                                { id: 'TRANSPORTE', etiqueta: 'Transporte' },
                                { id: 'MANTENIMIENTO', etiqueta: 'Mantenimiento' },
                            ]}
                        />
                    </div>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground">Egresos a dispersar</span>
                            <Pestanas
                                tamano="sm"
                                value={modoDevueltos ? 'DEVUELTOS' : 'EGRESOS'}
                                onChange={(v) => { setModoDevueltos(v === 'DEVUELTOS'); setSeleccion(new Set()); setError(null) }}
                                items={[
                                    { id: 'EGRESOS', etiqueta: 'Egresos' },
                                    { id: 'DEVUELTOS', etiqueta: `Reintegrados ${formatters.currency(totalDevuelto)}` },
                                ]}
                            />
                        </div>
                        {opciones.length === 0 ? (
                            <p className="rounded-md border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                                {modoDevueltos ? 'Todavía no hay dinero reintegrado para usar.' : 'No hay egresos con saldo para dispersar.'}
                            </p>
                        ) : (
                            <ul className="divide-y rounded-md border">
                                {opciones.map((e) => (
                                    <li key={e.id}>
                                        <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/40">
                                            <input type="checkbox" className="h-4 w-4 accent-primary" checked={seleccion.has(e.id)} onChange={() => alternarSeleccion(e.id)} />
                                            <span className="min-w-0 flex-1">
                                                <span className="block text-sm font-semibold">{e.numero_anticipo}{e.fecha_anticipo && <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">· {fechaAnticipo(e.fecha_anticipo)}</span>}</span>
                                                <span className="block truncate text-[11px] text-muted-foreground">{e.solicitante?.trim() || 'Sin solicitante'}{e.motivo_general ? ` · ${e.motivo_general}` : ''}</span>
                                            </span>
                                            <span className="font-mono text-sm">{formatters.currency(montoDe(e))}</span>
                                        </label>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Campo etiqueta="Fecha">
                            <FechaInput value={fecha} onChange={setFecha} />
                            {fecha > hoyIso() && (
                                <span role="status" className="flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                    <AlertCircle className="h-3 w-3 shrink-0" /> Es una fecha futura: el cuadre semanal usa esta fecha, y no lo tomará hasta esa semana.
                                </span>
                            )}
                        </Campo>
                        <Campo etiqueta="Hora">
                            <Input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
                        </Campo>
                    </div>
                </section>

                <section className="nu-card space-y-4 p-5">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Truck className="h-4 w-4 text-primary" />
                            <div>
                                <h2 className="text-sm font-bold text-foreground">
                                    {editandoClave != null ? `Editar ${quien}` : `Agregar ${quien}`}
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    {esMtto ? 'Empleado que recibe el anticipo; los gastos (componente, vehículo, proveedor) los legaliza después' : 'Vehículo, conductor y tramo del viaje'}
                                </p>
                            </div>
                        </div>
                        {editandoClave != null && (
                            <Button type="button" variant="soft" size="sm" onClick={cancelarEdicion} className="gap-1">
                                <X className="h-3.5 w-3.5" /> Cancelar
                            </Button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Campo etiqueta={esMtto ? 'Empleado' : 'Conductor'}>
                            <Select value={borrador.conductorId} onChange={(e) => (esMtto ? cambiarBorrador({ conductorId: e.target.value }) : elegirConductor(e.target.value))}>
                                <option value="">Selecciona…</option>
                                {personas.map((c) => (
                                    <option key={c.id} value={c.id}>{c.nombre}</option>
                                ))}
                            </Select>
                            {sinTerceroBorrador && (
                                <span className="text-[11px] text-amber-600 dark:text-amber-400">
                                    Sin tercero SIESA: asígnalo en Maestros → Usuarios (campo Tercero de SIESA) para poder enviar su PLC a contabilidad.
                                </span>
                            )}
                        </Campo>
                        {!esMtto && (<>
                        <Campo etiqueta="Vehículo">
                            <Select value={borrador.vehiculoId} onChange={(e) => elegirVehiculo(e.target.value)}>
                                <option value="">Selecciona…</option>
                                {cat.vehiculos.map((v) => (
                                    <option key={v.id} value={v.id}>{v.placa}</option>
                                ))}
                            </Select>
                        </Campo>
                        <Campo etiqueta="Tramo">
                            <Combobox
                                options={opcionesTramos}
                                value={borrador.tramoId}
                                onChange={elegirTramo}
                                placeholder="Selecciona…"
                                searchPlaceholder="Buscar tramo…"
                                emptyText="Sin tramos coincidentes"
                            />
                        </Campo>
                        <Campo etiqueta="Tipo de tramo" opcional>
                            <Select value={borrador.tipoTramoId} onChange={(e) => cambiarBorrador({ tipoTramoId: e.target.value })}>
                                <option value="">{borrador.tramoId ? 'Tipo del tramo' : 'Selecciona el tramo'}</option>
                                {cat.tipos.map((t) => (
                                    <option key={t.id} value={t.id}>{t.nombre}</option>
                                ))}
                            </Select>
                        </Campo>
                        <Campo etiqueta="Salida">
                            <FechaInput value={borrador.salida} onChange={(v) => cambiarBorrador({ salida: v })} />
                        </Campo>
                        <Campo etiqueta="Llegada" opcional>
                            <FechaInput value={borrador.llegada} min={borrador.salida || undefined} onChange={(v) => cambiarBorrador({ llegada: v })} />
                        </Campo>
                        <Campo etiqueta="Toneladas" opcional>
                            <Input
                                inputMode="decimal"
                                value={borrador.toneladas}
                                onChange={(e) => editarToneladas(e.target.value)}
                                placeholder="0"
                            />
                            {borrador.conductorId && cargandoPeso && (
                                <span className="text-[11px] text-muted-foreground">Consultando carga asignada…</span>
                            )}
                            {borrador.conductorId && !cargandoPeso && pesoCarga && (
                                pesoCarga.kg == null ? (
                                    <span className="text-[11px] text-amber-600 dark:text-amber-400">
                                        No se pudo consultar el peso en SIESA; ingrésalo manualmente.
                                    </span>
                                ) : pesoCarga.facturas.length === 0 ? (
                                    <span className="text-[11px] text-muted-foreground">Sin facturas asignadas</span>
                                ) : pesoCarga.kg > 0 && pesoCarga.toneladas != null ? (
                                    <span className="text-[11px] leading-snug text-muted-foreground">
                                        Carga asignada: {formatters.number(pesoCarga.kg)} kg ({formatters.number(pesoCarga.toneladas)} t) ·{' '}
                                        {redondeaBorrador ? `redondeado a ${Math.ceil(pesoCarga.toneladas)} t` : 'sin redondeo'}
                                        {pesoCarga.facturas.length <= 3 && (
                                            <span className="block truncate text-[10px]">
                                                {pesoCarga.facturas.map((f) => `${f.factura} (${formatters.number(f.peso_kg)} kg)`).join(', ')}
                                            </span>
                                        )}
                                    </span>
                                ) : (
                                    <span className="text-[11px] text-muted-foreground">Carga asignada: 0 kg (0 t)</span>
                                )
                            )}
                        </Campo>
                        </>)}
                        <Campo etiqueta={esMtto ? 'Valor entregado' : 'Valor a dispersar'}>
                            <Input
                                inputMode="numeric"
                                className="font-mono tabular-nums"
                                value={borrador.valor ? Number(borrador.valor).toLocaleString('es-CO') : ''}
                                onChange={(e) => cambiarBorrador({ valor: soloDigitos(e.target.value) })}
                                placeholder="$ 0"
                            />
                        </Campo>
                        {!esMtto && estimacion.data && (() => {
                            const est = estimacion.data
                            const valorActual = Number(borrador.valor) || 0
                            if (est.sin_tipo_camion) {
                                return (
                                    <p className="text-[11px] text-muted-foreground sm:col-span-2">
                                        Este vehículo no tiene tipo de camión: no se aplican gastos fijos. Asígnalo en Egresos fijos.
                                    </p>
                                )
                            }
                            if (est.total <= 0) return null
                            const corto = valorActual < est.total
                            return (
                                <div
                                    className={cn(
                                        'flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[11px] sm:col-span-2',
                                        corto && valorActual > 0 ? 'border-amber-500/40 bg-amber-500/10' : 'border-border/70 bg-muted/30'
                                    )}
                                >
                                    <span className="text-muted-foreground">
                                        Gastos fijos del tramo ({est.tipo_camion}, {est.conceptos.length} {est.conceptos.length === 1 ? 'concepto' : 'conceptos'}):{' '}
                                        <b className="font-mono text-foreground">{formatters.currency(est.total)}</b>
                                        {corto && valorActual > 0 && (
                                            <span className="block font-semibold text-amber-700 dark:text-amber-400">
                                                Con este valor los gastos fijos no se aplican al conductor.
                                            </span>
                                        )}
                                    </span>
                                    {corto && (
                                        <Button type="button" variant="soft" size="sm" className="h-7 text-[11px]" onClick={() => cambiarBorrador({ valor: String(Math.ceil(est.total)) })}>
                                            Usar {formatters.currency(Math.ceil(est.total))}
                                        </Button>
                                    )}
                                </div>
                            )
                        })()}
                    </div>

                    {esMtto && (
                        <div className="space-y-3 border-t pt-4">
                            <div>
                                <h3 className="text-sm font-bold text-foreground">Gastos</h3>
                                <p className="text-xs text-muted-foreground">Componentes, vehículo y proveedor</p>
                            </div>
                            {borrador.gastos.map((g, i) => (
                                <div key={i} className="space-y-3 rounded-xl bg-muted/40 p-3">
                                    <div className="flex items-center justify-between">
                                        <strong className="text-xs text-foreground">Gasto {i + 1}</strong>
                                        <button type="button" className="detail-icon-btn detail-icon-btn--danger" title={`Quitar gasto ${i + 1}`} onClick={() => quitarGasto(i)}>
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <Campo etiqueta="Componente">
                                            <Select value={g.componenteId} onChange={(e) => cambiarGasto(i, { componenteId: e.target.value, subcomponenteId: '' })}>
                                                <option value="">Selecciona…</option>
                                                {cat.componentes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                                            </Select>
                                        </Campo>
                                        <Campo etiqueta="Subcomponente" opcional>
                                            <Select value={g.subcomponenteId} onChange={(e) => cambiarGasto(i, { subcomponenteId: e.target.value })}>
                                                <option value="">{g.componenteId ? 'Selecciona…' : 'Elige el componente'}</option>
                                                {cat.subcomponentes.filter((x) => String(x.componente_id) === g.componenteId).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                                            </Select>
                                        </Campo>
                                        <Campo etiqueta="Proveedor">
                                            <Combobox
                                                options={cat.proveedores.map((p) => ({ value: String(p.id), label: p.nombre }))}
                                                value={g.terceroId}
                                                onChange={(v) => cambiarGasto(i, { terceroId: v })}
                                                placeholder="Selecciona…"
                                                searchPlaceholder="Buscar proveedor…"
                                                emptyText="Sin proveedores coincidentes"
                                            />
                                        </Campo>
                                        <Campo etiqueta="Vehículo">
                                            <Select value={g.vehiculoId} onChange={(e) => cambiarGasto(i, { vehiculoId: e.target.value })}>
                                                <option value="">Selecciona…</option>
                                                {cat.vehiculos.map((v) => <option key={v.id} value={v.id}>{v.placa}</option>)}
                                            </Select>
                                        </Campo>
                                        <Campo etiqueta="Valor">
                                            <Input
                                                inputMode="numeric"
                                                className="font-mono tabular-nums"
                                                value={g.valor ? Number(g.valor).toLocaleString('es-CO') : ''}
                                                onChange={(e) => cambiarGasto(i, { valor: soloDigitos(e.target.value) })}
                                                placeholder="$ 0"
                                            />
                                        </Campo>
                                        <Campo etiqueta="Detalle" opcional>
                                            <Input value={g.detalle} maxLength={250} onChange={(e) => cambiarGasto(i, { detalle: e.target.value })} />
                                        </Campo>
                                        <Campo etiqueta="Observación" opcional>
                                            <Input value={g.observacion} maxLength={250} onChange={(e) => cambiarGasto(i, { observacion: e.target.value })} />
                                        </Campo>
                                    </div>
                                </div>
                            ))}
                            <div className="flex items-center justify-between gap-2">
                                <Button type="button" variant="soft" size="sm" className="gap-1" onClick={agregarGasto}>
                                    <Plus className="h-3.5 w-3.5" /> Agregar gasto
                                </Button>
                                <span className="text-xs text-muted-foreground">
                                    Gastos: <strong className="font-mono text-foreground">{formatters.currency(totalGastosBorrador)}</strong>
                                    {' · '}Saldo:{' '}
                                    <strong className={cn('font-mono', totalGastosBorrador > (Number(borrador.valor) || 0) ? 'text-destructive' : 'text-foreground')}>
                                        {formatters.currency((Number(borrador.valor) || 0) - totalGastosBorrador)}
                                    </strong>
                                </span>
                            </div>
                        </div>
                    )}

                    {errorForm && (
                        <p role="alert" className="modal-alert-error flex items-center gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0" /> {errorForm}
                        </p>
                    )}

                    <div className="flex justify-end pt-1">
                        <Button type="button" variant={editandoClave != null ? 'default' : 'soft'} className="w-full gap-2 sm:w-auto" onClick={agregarOActualizar}>
                            {editandoClave != null ? (
                                <><Check className="h-4 w-4" /> Guardar cambios</>
                            ) : (
                                <><Plus className="h-4 w-4" /> Agregar al listado</>
                            )}
                        </Button>
                    </div>
                </section>
            </div>

            {/* ── Columna derecha: Listado a dispersar ── */}
            <div className="nu-card flex flex-col overflow-hidden lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5">
                    <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-primary" />
                        <h2 className="text-sm font-bold text-foreground">
                            Listado a dispersar ({filas.length})
                        </h2>
                    </div>
                    {grupo && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 font-mono text-xs font-bold text-primary">
                            <Hash className="h-3 w-3" />
                            {grupo.egresos.map((e) => e.numero_anticipo).join(' + ')}
                        </span>
                    )}
                </div>

                {/* Franja de saldo del solicitante */}
                {grupo && (
                    <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2.5 text-xs">
                        <span className="rounded-full bg-[var(--nu-fill)] px-3 py-1 text-muted-foreground">
                            Disponible: <strong className="font-mono text-foreground">{formatters.currency(grupo.disponible)}</strong>
                        </span>
                        <span className="rounded-full bg-primary/10 px-3 py-1 text-primary">
                            A dispersar: <strong className="font-mono">{formatters.currency(total)}</strong>
                        </span>
                        <span
                            className={cn(
                                'rounded-full px-3 py-1',
                                restante < 0
                                    ? 'bg-destructive/10 text-destructive'
                                    : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            )}
                        >
                            Queda: <strong className="font-mono">{formatters.currency(restante)}</strong>
                        </span>
                    </div>
                )}

                <div className="overflow-x-auto">
                    {filas.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--nu-fill)] text-muted-foreground">
                                <Truck className="h-5 w-5" />
                            </div>
                            <p className="text-sm font-semibold text-foreground">Sin {quienes} en el listado</p>
                            <p className="max-w-xs text-xs text-muted-foreground">
                                Completa los datos del {quien} en el formulario de la izquierda y haz clic en <strong>Agregar al listado</strong>.
                            </p>
                        </div>
                    ) : (
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-border">
                                    <th className="whitespace-nowrap bg-muted px-4 py-3 text-left text-[10px] nu-th shadow-[inset_0_-1px_0_hsl(var(--border))]">{esMtto ? 'Empleado' : 'Conductor'}</th>
                                    {!esMtto && (<>
                                    <th className="whitespace-nowrap bg-muted px-4 py-3 text-left text-[10px] nu-th shadow-[inset_0_-1px_0_hsl(var(--border))]">Tramo</th>
                                    <th className="whitespace-nowrap bg-muted px-4 py-3 text-left text-[10px] nu-th shadow-[inset_0_-1px_0_hsl(var(--border))]">Fechas</th>
                                    </>)}
                                    <th className="whitespace-nowrap bg-muted px-4 py-3 text-right text-[10px] nu-th shadow-[inset_0_-1px_0_hsl(var(--border))]">Valor</th>
                                    <th className="w-20 bg-muted px-3 py-3 shadow-[inset_0_-1px_0_hsl(var(--border))]" />
                                </tr>
                            </thead>
                            <tbody>
                                {filas.map((f) => {
                                    const cond = personas.find((c) => String(c.id) === f.conductorId)
                                    const veh = cat.vehiculos.find((v) => String(v.id) === f.vehiculoId)
                                    const tramo = cat.tramos.find((t) => String(t.id) === f.tramoId)
                                    const tipo = cat.tipos.find((t) => String(t.id) === f.tipoTramoId)
                                    const editando = editandoClave === f.clave
                                    return (
                                        <tr
                                            key={f.clave}
                                            className={cn(
                                                'border-b border-border/40 transition-colors last:border-0 hover:bg-muted/30',
                                                editando && 'bg-primary/5'
                                            )}
                                        >
                                            <td className="px-4 py-3">
                                                <p className="font-semibold text-foreground">{cond?.nombre ?? '—'}</p>
                                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                                    {veh && <span className="detail-badge detail-badge--mono">{veh.placa}</span>}
                                                    {esMtto && f.gastos.length > 0 && (
                                                        <span className="detail-badge">{f.gastos.length} {f.gastos.length === 1 ? 'gasto' : 'gastos'} · {formatters.currency(f.gastos.reduce((t, g) => t + (Number(g.valor) || 0), 0))}</span>
                                                    )}
                                                    {cond?.tiene_tercero_siesa === false && (
                                                        <span className="detail-badge detail-badge--warning">Sin tercero SIESA</span>
                                                    )}
                                                </div>
                                            </td>
                                            {!esMtto && (<>
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-foreground">{tramo?.nombre ?? '—'}</p>
                                                <p className="text-[10px] text-muted-foreground">
                                                    {[tipo?.nombre, f.toneladas ? `${f.toneladas} t` : null].filter(Boolean).join(' · ') || '—'}
                                                </p>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3 font-mono text-muted-foreground">
                                                <p>{f.salida}</p>
                                                {f.llegada && <p className="text-[10px]">→ {f.llegada}</p>}
                                            </td>
                                            </>)}
                                            <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums text-foreground">
                                                {formatters.currency(Number(f.valor) || 0)}
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-3 text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        className="detail-icon-btn"
                                                        title="Editar"
                                                        onClick={() => iniciarEdicion(f)}
                                                    >
                                                        <Edit2 className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="detail-icon-btn detail-icon-btn--danger"
                                                        title="Quitar del listado"
                                                        onClick={() => quitarFila(f.clave)}
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Pie con error y botón Dispersar */}
                <div className="space-y-3 border-t bg-card px-4 py-3.5">
                    {error && (
                        <p role="alert" className="modal-alert-error flex items-center gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
                        </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-muted-foreground">
                            Total a dispersar:{' '}
                            <strong className={cn('font-mono text-sm', restante < 0 ? 'text-destructive' : 'text-primary')}>
                                {formatters.currency(total)}
                            </strong>
                        </div>
                        <Button
                            type="button"
                            className="nu-btn nu-btn-primary gap-2"
                            onClick={() => void dispersar()}
                            disabled={enviando || !grupo || filas.length === 0 || restante < 0}
                        >
                            {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                            Dispersar {filas.length > 0 ? `(${filas.length})` : ''}
                        </Button>
                    </div>
                </div>
            </div>

            {/* ── Buscador por placa: qué hay pendiente de un vehículo en todos los anticipos ── */}
            <div className="lg:col-span-12">
                <BuscadorPlaca />
            </div>

            {/* ── Tablero: dispersiones ya hechas y en qué va cada una ── */}
            <section className="nu-card overflow-hidden lg:col-span-12">
                <div className="flex items-center gap-2 border-b px-4 py-3.5">
                    <ListChecks className="h-4 w-4 text-primary" />
                    <div>
                        <h2 className="text-sm font-bold text-foreground">Dispersiones hechas ({conDispersiones.length})</h2>
                        <p className="text-xs text-muted-foreground">A quién se le repartió cada egreso y en qué lo ha gastado</p>
                    </div>
                </div>
                {conDispersiones.length === 0 ? (
                    <p className="px-4 py-10 text-center text-xs text-muted-foreground">Todavía no hay egresos dispersados.</p>
                ) : (
                    <div className="divide-y divide-border/50">
                        {conDispersiones.map((e) => {
                            const abierto = tableroAbierto(e.id)
                            const pct = e.valor_total > 0 ? Math.min(100, Math.round((e.dispersado / e.valor_total) * 100)) : 0
                            return (
                                <div key={e.id}>
                                    <button
                                        type="button"
                                        onClick={() => alternarTablero(e.id)}
                                        className={cn('flex w-full items-center gap-3 px-4 py-3 text-left text-xs transition-colors hover:bg-muted/30', abierto && 'bg-primary/5')}
                                        aria-expanded={abierto}
                                    >
                                        <ChevronRight className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', abierto && 'rotate-90')} />
                                        <span className="min-w-0 flex-1">
                                            <span className="flex items-center gap-1 font-mono font-bold text-primary">
                                                <Hash className="h-3 w-3" />{e.desembolso_docto}
                                                <span className="font-normal text-muted-foreground">· {e.numero_anticipo}{e.fecha_anticipo ? ` · ${fechaAnticipo(e.fecha_anticipo)}` : ''}</span>
                                            </span>
                                            <span className="block truncate text-[11px] text-muted-foreground">{e.motivo_general || e.solicitante}</span>
                                        </span>
                                        <span className="hidden w-40 sm:block">
                                            <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                                                <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                                            </span>
                                            <span className="mt-1 block text-[10px] text-muted-foreground">{pct}% repartido</span>
                                        </span>
                                        <span className="text-right">
                                            <span className="block font-mono font-semibold text-foreground">{formatters.currency(e.dispersado)}</span>
                                            <span className="block font-mono text-[10px] text-muted-foreground">de {formatters.currency(e.valor_total)}</span>
                                        </span>
                                    </button>
                                    {abierto && (
                                        <div className="bg-muted/10 px-4 py-3 pl-11">
                                            <TrazabilidadEgreso solicitudId={e.id} valorDesembolsado={e.valor_total} />
                                        </div>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                )}
            </section>

            {/* ── Mantenimiento: gastos y legalización de los anticipos ya dispersados (control interno) ── */}
            <MantenimientoPorLegalizar />
        </div>
    )
}
