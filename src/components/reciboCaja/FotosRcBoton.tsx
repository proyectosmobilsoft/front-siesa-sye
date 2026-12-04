import { useEffect, useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Cargando } from '@/components/ui/cargando'
import { reciboCajaApi, type EvidenciaRC } from '@/api/reciboCaja'

const fechaHora = (iso: string) =>
  new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(iso) ? iso : `${iso}Z`).toLocaleString('es-CO', {
    timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })

export function FotosRcBoton({ evidencia, numero }: { evidencia?: EvidenciaRC; numero: number }) {
  const [abierto, setAbierto] = useState(false)
  const [urls, setUrls] = useState<string[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const solicitud = useRef(0)

  useEffect(() => () => { solicitud.current += 1 }, [])
  useEffect(() => () => { urls.forEach((url) => URL.revokeObjectURL(url)) }, [urls])

  if (!evidencia?.fotos?.length) return null

  const abrir = async () => {
    const actual = ++solicitud.current
    setAbierto(true)
    setUrls([])
    setError(null)
    setCargando(true)
    const resultados = await Promise.allSettled(evidencia.fotos.map((id) => reciboCajaApi.fotoEvidencia(id)))
    if (actual !== solicitud.current) {
      resultados.forEach((r) => { if (r.status === 'fulfilled') URL.revokeObjectURL(r.value) })
      return
    }
    const fallo = resultados.find((r) => r.status === 'rejected')
    if (fallo?.status === 'rejected') {
      resultados.forEach((r) => { if (r.status === 'fulfilled') URL.revokeObjectURL(r.value) })
      const yaNoEstan = resultados.some((r) => r.status === 'rejected' &&
        [410, 404].includes((r.reason as { response?: { status?: number } })?.response?.status ?? 0))
      setError(yaNoEstan
        ? 'Las fotos de este RC ya no están en el servidor.'
        : 'No se pudieron cargar las fotos. Intenta de nuevo.')
    } else {
      setUrls(resultados.map((r) => (r as PromiseFulfilledResult<string>).value))
    }
    setCargando(false)
  }

  const cerrar = () => {
    solicitud.current += 1
    setAbierto(false)
    setUrls([])
  }

  return (
    <>
      <button
        type="button"
        onClick={(ev) => { ev.stopPropagation(); void abrir() }}
        className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[10px] font-semibold text-primary transition-colors hover:bg-primary/10"
        title="Ver las fotos del RC"
      >
        <Camera className="h-3 w-3" /> Fotos ({evidencia.fotos.length})
      </button>
      <Modal
        isOpen={abierto}
        onClose={cerrar}
        title={`Evidencia — RC ${numero}`}
        subtitle={`Recibió: ${evidencia.receptor_nombre || '—'} · ${fechaHora(evidencia.created_at)}`}
        className="modal-lg"
      >
        <div className="modal-stack">
          {cargando ? <Cargando texto="Cargando fotos" compacto /> : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {urls.map((url, i) => (
                <a key={url} href={url} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-xl border border-border bg-[var(--nu-fill)] transition-colors hover:border-primary/40" title="Abrir imagen en tamaño completo">
                  <img src={url} alt={`Foto ${i + 1} del RC ${numero}`} className="max-h-[420px] w-full object-contain" />
                </a>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </>
  )
}
