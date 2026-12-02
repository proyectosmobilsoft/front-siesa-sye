import { useState } from 'react'
import { Camera } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Cargando } from '@/components/ui/cargando'
import { asignacionCobroApi, EntregadaSinRc } from '@/api/asignacionCobro'

const fechaHora = (iso: string) =>
    new Date(iso.endsWith('Z') ? iso : `${iso}Z`).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/**
 * Botón "Fotos (N)" de una factura entregada sin RC: abre la evidencia que tomó el conductor
 * (las fotos requieren sesión, por eso se bajan con el API y se muestran como URL local).
 * Sin fotos no se dibuja nada.
 */
export function FotosEntregaBoton({ entrega }: { entrega: EntregadaSinRc }) {
    const [abierto, setAbierto] = useState(false)
    const [urls, setUrls] = useState<string[]>([])
    const [cargando, setCargando] = useState(false)
    const [error, setError] = useState<string | null>(null)
    if (!entrega.fotos?.length) return null

    const abrir = async () => {
        setAbierto(true)
        setUrls([])
        setError(null)
        setCargando(true)
        try {
            setUrls(await Promise.all(entrega.fotos.map((id) => asignacionCobroApi.fotoEntrega(id))))
        } catch (e) {
            const estado = (e as { response?: { status?: number } })?.response?.status
            setError(estado === 410 || estado === 404
                ? 'Las fotos de esta entrega ya no están en el servidor.'
                : 'No se pudieron cargar las fotos. Intenta de nuevo.')
        } finally {
            setCargando(false)
        }
    }
    const cerrar = () => {
        urls.forEach((u) => URL.revokeObjectURL(u))
        setUrls([])
        setAbierto(false)
    }

    return (
        <>
            <button
                type="button"
                onClick={(ev) => { ev.stopPropagation(); void abrir() }}
                className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[10px] font-semibold text-primary transition-colors hover:bg-primary/10"
                title="Ver las fotos de la entrega"
            >
                <Camera className="h-3 w-3" /> Fotos ({entrega.fotos.length})
            </button>
            <Modal
                isOpen={abierto}
                onClose={cerrar}
                title={`Evidencia — ${`${(entrega.prefijo_docto ?? '').trim()} ${entrega.numero_factura ?? entrega.rowid_factura}`.trim()}`}
                subtitle={`${entrega.cliente_nombre ?? `Cliente #${entrega.rowid_tercero}`} · Recibió: ${entrega.receptor_nombre ?? '—'} · ${fechaHora(entrega.entrega_at)}`}
                className="modal-lg"
            >
                <div className="modal-stack">
                    {entrega.nota && (
                        <div className="modal-summary-footer"><span>Nota de entrega: <strong>{entrega.nota}</strong></span></div>
                    )}
                    {cargando ? <Cargando texto="Cargando fotos" compacto /> : error ? (
                        <p className="text-sm text-destructive">{error}</p>
                    ) : (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {urls.map((u, i) => (
                                <a key={u} href={u} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-xl border border-border bg-[var(--nu-fill)] transition-colors hover:border-primary/40" title="Abrir imagen en tamaño completo">
                                    <img src={u} alt={`Foto ${i + 1} de la entrega`} className="max-h-[420px] w-full object-contain" />
                                </a>
                            ))}
                        </div>
                    )}
                </div>
            </Modal>
        </>
    )
}
