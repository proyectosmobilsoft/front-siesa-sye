import { useState, useEffect } from 'react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AlertCircle } from 'lucide-react'
import { financieroApi, CondicionPago, ConfigDescuento } from '@/api/financiero'

interface CondicionPagoModalProps {
    isOpen: boolean
    onClose: () => void
    condicion: CondicionPago | null
    /** Configuración de descuento financiero (BD2) de esta condición, vinculada por su código SIESA */
    configs?: ConfigDescuento[]
}

export const CondicionPagoModal = ({ isOpen, onClose, condicion, configs = [] }: CondicionPagoModalProps) => {
    const isEditing = !!condicion

    const [code, setCode] = useState('')
    const [descripcion, setDescripcion] = useState('')
    const [status, setStatus] = useState(1)
    const [diasVcto, setDiasVcto] = useState(0)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [diasDescuento, setDiasDescuento] = useState<Record<number, string>>({})
    const [guardandoDias, setGuardandoDias] = useState<number | null>(null)
    const [mensajeDias, setMensajeDias] = useState<string | null>(null)

    useEffect(() => {
        if (!isOpen) return

        setCode(condicion?.code ?? '')
        setDescripcion(condicion?.descripcion ?? '')
        setStatus(condicion?.status === true || condicion?.status === 1 ? 1 : 0)
        setDiasVcto(condicion?.dias_vcto ?? 0)
        setError(null)
        setDiasDescuento(Object.fromEntries(configs.filter((c) => c.id != null).map((c) => [c.id as number, String(c.dias_limite)])))
        setMensajeDias(null)
    }, [isOpen, condicion?.code])

    const guardarDias = async (cfg: ConfigDescuento) => {
        if (cfg.id == null || cfg.condicion_pago_id == null) return
        const texto = (diasDescuento[cfg.id] ?? '').trim()
        if (!/^\d+$/.test(texto)) { setMensajeDias('Los días deben ser un entero mayor o igual a 0'); return }
        try {
            setGuardandoDias(cfg.id)
            setMensajeDias(null)
            await financieroApi.actualizarConfigDescuento(cfg.id, {
                condicion_pago_id: cfg.condicion_pago_id,
                porcentaje_descuento: cfg.porcentaje_descuento,
                dias_limite: Number(texto),
                mostrar_aviso: cfg.mostrar_aviso,
                activo: cfg.activo,
                descripcion: cfg.descripcion,
                name: cfg.name,
            })
            setMensajeDias('Días guardados. Aplican de inmediato a los nuevos recibos.')
        } catch (err: any) {
            setMensajeDias(err?.response?.data?.message || 'No se pudieron guardar los días')
        } finally {
            setGuardandoDias(null)
        }
    }

    const handleSave = async () => {
        if (!code.trim() || !descripcion.trim()) {
            setError('Código y descripción son obligatorios')
            return
        }

        try {
            setIsSubmitting(true)
            setError(null)

            if (isEditing && condicion?.code) {
                await financieroApi.actualizarCondicionPago(condicion.code, {
                    cia: 1,
                    descripcion: descripcion.trim(),
                    dias_vcto: Number(diasVcto) || 0,
                    dias_pronto_pago: 0,
                    tasa_descto_pp: 0,
                    tasa_mora: 0,
                    monto_min_mora: 0,
                    notas: null,
                    numero_cuotas: 1,
                    ind_estado: status,
                })
            } else {
                await financieroApi.crearCondicionPago({
                    cia: 1,
                    codigo: code.trim(),
                    descripcion: descripcion.trim(),
                    dias_vcto: Number(diasVcto) || 0,
                    dias_pronto_pago: 0,
                    tasa_descto_pp: 0,
                    tasa_mora: 0,
                    monto_min_mora: 0,
                    notas: null,
                    numero_cuotas: 1,
                    modo_periodicidad: 1,
                    ind_estado: status,
                })
            }
            onClose()
        } catch (err: any) {
            console.error('Error al guardar condición de pago:', err)
            setError(err?.response?.data?.message || err?.message || 'Error al guardar')
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={isEditing ? 'Editar Condición de Pago' : 'Nueva Condición de Pago'}
            className="max-w-lg"
        >
            <div className="mt-3 space-y-4">
                {error && (
                    <div className="p-2.5 text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-lg flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 flex-shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Código <span className="text-destructive">*</span></label>
                        <Input
                            placeholder="Ej. 30D"
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            className="h-10"
                            autoComplete="off"
                            disabled={isEditing}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estado</label>
                        <div
                            onClick={() => setStatus((s) => (s === 1 ? 0 : 1))}
                            className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg border-2 cursor-pointer transition-all select-none h-10 ${status === 1 ? 'border-green-500/50 bg-green-500/10 text-green-700 dark:text-green-400' : 'border-destructive/50 bg-destructive/10 text-destructive'}`}
                        >
                            <div className={`w-2.5 h-2.5 rounded-full ${status === 1 ? 'bg-green-500' : 'bg-destructive'}`} />
                            <span className="text-sm font-semibold">{status === 1 ? 'Activo' : 'Inactivo'}</span>
                        </div>
                    </div>
                </div>

                <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Descripción <span className="text-destructive">*</span></label>
                    <Input
                        placeholder="Ej. CREDITO 30 DIAS"
                        value={descripcion}
                        onChange={(e) => setDescripcion(e.target.value)}
                        className="h-10"
                        autoComplete="off"
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Días de vencimiento</label>
                        <Input
                            type="number"
                            placeholder="0"
                            value={diasVcto}
                            onChange={(e) => setDiasVcto(Number(e.target.value) || 0)}
                            className="h-10"
                            min="0"
                        />
                        <p className="text-xs text-amber-700 dark:text-amber-400">
                            Ojo: este plazo y el botón "Actualizar" se guardan directamente en SIESA y cambian el vencimiento de las facturas nuevas con esta condición.
                            Para ampliar los días del descuento financiero usa el campo "Días para el descuento financiero" de abajo.
                        </p>
                    </div>
                </div>

                {isEditing && configs.length > 0 && (
                    <div className="space-y-2 border-t pt-4">
                        <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Días para el descuento financiero</label>
                        {configs.map((cfg) => (
                            <div key={cfg.id} className="flex items-center gap-2">
                                <Input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={cfg.id != null ? diasDescuento[cfg.id] ?? '' : ''}
                                    onChange={(e) => cfg.id != null && setDiasDescuento((a) => ({ ...a, [cfg.id as number]: e.target.value }))}
                                    className="h-10"
                                    disabled={guardandoDias !== null}
                                />
                                <Button type="button" variant="outline" className="shrink-0" onClick={() => guardarDias(cfg)} disabled={guardandoDias !== null}>
                                    {guardandoDias === cfg.id ? 'Guardando...' : 'Guardar días'}
                                </Button>
                            </div>
                        ))}
                        {mensajeDias && <p className="text-xs text-foreground" role="status">{mensajeDias}</p>}
                        <p className="text-xs text-muted-foreground">
                            Aplica solo a los RC hechos desde esta plataforma (web y app). SIESA y la factura impresa mantienen sus propios días.
                            Si es menor o igual a los de SIESA no cambia nada; si es mayor, amplía la ventana del descuento.
                        </p>
                    </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onClose}
                        disabled={isSubmitting}
                    >
                        Cancelar
                    </Button>
                    <Button
                        type="button"
                        onClick={handleSave}
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? 'Guardando...' : isEditing ? 'Actualizar' : 'Crear'}
                    </Button>
                </div>
            </div>
        </Modal>
    )
}
