import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { ticketsApi, type NotificacionTicket, type Ticket } from '@/api/tickets'
import { DetalleTicketModal } from './DetalleTicket'
import { etiquetaEstado } from './estadoTicket'

const codigo = (id: number) => `INC-${String(id).padStart(6, '0')}`
const fecha = (v: string) => new Date(v).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' })

/** Campana del header: tickets míos (reportados, tomados o cerrados por mí) con novedad o comentario sin ver. */
export function CampanaTickets() {
  const [items, setItems] = useState<NotificacionTicket[]>([])
  const [abierta, setAbierta] = useState(false)
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const caja = useRef<HTMLDivElement>(null)

  const cargar = useCallback(() => { ticketsApi.notificaciones().then(setItems).catch(() => {}) }, [])
  useEffect(() => {
    cargar()
    const t = setInterval(() => { if (!document.hidden) cargar() }, 60_000)
    return () => clearInterval(t)
  }, [cargar])
  useEffect(() => {
    if (!abierta) return
    const fuera = (e: MouseEvent) => { if (caja.current && !caja.current.contains(e.target as Node)) setAbierta(false) }
    document.addEventListener('mousedown', fuera)
    return () => document.removeEventListener('mousedown', fuera)
  }, [abierta])

  const abrir = async (n: NotificacionTicket) => {
    setAbierta(false)
    try { setTicket(await ticketsApi.detalle(n.id)) } catch { return }
    setItems((prev) => prev.filter((i) => i.id !== n.id))
  }

  return <div ref={caja} className="relative">
    <button type="button" aria-label={`Novedades de tickets${items.length ? `: ${items.length}` : ''}`} title="Novedades de tus tickets"
      onClick={() => { setAbierta((v) => !v); if (!abierta) cargar() }}
      className="relative flex h-9 w-9 items-center justify-center rounded-md border bg-muted/40 text-muted-foreground hover:text-foreground">
      <Bell className="h-4 w-4" />
      {items.length > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">{items.length > 9 ? '9+' : items.length}</span>}
    </button>
    {abierta && <div className="absolute right-0 z-50 mt-2 w-80 max-w-[90vw] rounded-xl border bg-card p-2 shadow-lg">
      {!items.length ? <p className="p-3 text-sm text-muted-foreground">Sin novedades en tus tickets.</p> :
        <ul className="max-h-96 space-y-1 overflow-y-auto">{items.map((n) => <li key={n.id}>
          <button type="button" onClick={() => void abrir(n)} className="w-full rounded-lg p-2 text-left text-sm hover:bg-muted">
            <p className="font-semibold">{codigo(n.id)} · {n.titulo}</p>
            <p className="line-clamp-2 text-xs text-muted-foreground">{n.ultimo_comentario ? `${n.ultimo_autor}: ${n.ultimo_comentario}` : `Estado: ${etiquetaEstado(n.estado, n.pipeline_estado)}`}</p>
            <p className="text-[10px] text-muted-foreground">{fecha(n.updated_at)}</p>
          </button></li>)}</ul>}
    </div>}
    {ticket && <DetalleTicketModal ticket={ticket} onClose={() => setTicket(null)} />}
  </div>
}
