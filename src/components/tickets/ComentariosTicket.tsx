import { useEffect, useState } from 'react'
import { ticketsApi, type ComentarioTicket } from '@/api/tickets'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/button'

const fecha = (valor: string) => new Date(valor).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })

/** Conversación del ticket entre quien lo reportó y el equipo. Al abrirlo se marca como visto (campana). */
export function ComentariosTicket({ ticketId }: { ticketId: number }) {
  const miId = useAuthStore((s) => s.sesion?.id)
  const [lista, setLista] = useState<ComentarioTicket[]>([])
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    ticketsApi.comentarios(ticketId).then((d) => { if (vigente) setLista(d) }).catch(() => { if (vigente) setError('No se pudieron cargar los comentarios.') })
    ticketsApi.marcarLeido(ticketId).catch(() => {})
    return () => { vigente = false }
  }, [ticketId])

  const enviar = async () => {
    if (!texto.trim() || enviando) return
    setEnviando(true); setError('')
    try { setLista(await ticketsApi.comentar(ticketId, texto.trim())); setTexto('') }
    catch { setError('No se pudo enviar el comentario.') }
    finally { setEnviando(false) }
  }

  return <section className="space-y-2 border-t pt-3" aria-label="Comentarios">
    <h3 className="text-sm font-semibold">Comentarios ({lista.length})</h3>
    {!lista.length && !error && <p className="text-sm text-muted-foreground">Aún no hay comentarios.</p>}
    <ul className="space-y-2">{lista.map((c) => <li key={c.id} className={`rounded-lg p-2.5 text-sm ${c.es_staff ? 'bg-primary/10' : 'bg-muted/50'}`}>
      <p className="mb-0.5 text-xs text-muted-foreground"><strong className="text-foreground">{c.autor_nombre}{String(c.autor_id) === String(miId) ? ' (tú)' : ''}</strong>{c.es_staff ? ' · equipo' : ''} · {fecha(c.created_at)}</p>
      <p className="whitespace-pre-wrap break-words">{c.texto}</p>
    </li>)}</ul>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex items-end gap-2">
      <textarea value={texto} maxLength={2000} rows={2} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe un comentario…"
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void enviar() }}
        className="min-h-[2.5rem] flex-1 resize-y rounded border bg-background p-2 text-sm" />
      <Button size="sm" disabled={enviando || !texto.trim()} onClick={() => void enviar()}>{enviando ? 'Enviando…' : 'Comentar'}</Button>
    </div>
  </section>
}
