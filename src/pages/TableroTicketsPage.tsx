import { useCallback, useEffect, useState } from 'react'
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd'
import { ticketsApi, type NivelSla, type PipelineTicket, type RazonRechazo, type ResumenTickets, type Ticket, type TipoTrabajo } from '@/api/tickets'
import { InfoTicket } from '@/components/tickets/DetalleTicket'
import { InformeHorasTickets } from '@/components/tickets/InformeHorasTickets'
import { etiquetaEstado } from '@/components/tickets/estadoTicket'
import { estadoSla, horasAuto, nivelDe } from '@/utils/horasTickets'
import { BotonExcelDatos } from '@/components/ui/boton-excel'
import { Button } from '@/components/ui/button'
import { Pestanas } from '@/components/ui/pestanas'
import { descargarExcel } from '@/utils/exportarExcel'

type Pestaña = 'abiertos' | 'cerrados' | 'rechazados' | 'horas'
const vistas: Pestaña[] = ['abiertos', 'cerrados', 'rechazados', 'horas']
const nombres = { abiertos: 'Abiertos', cerrados: 'Cerrados', rechazados: 'Descartados', horas: 'Horas y servicio' }
const columnas: PipelineTicket[] = ['sin_tomar', 'tomado', 'en_progreso', 'listo']
const siguiente: Partial<Record<PipelineTicket, PipelineTicket>> = { tomado: 'en_progreso', en_progreso: 'listo', listo: 'cerrado' }
const razones: RazonRechazo[] = ['duplicado', 'no_es_error', 'informacion_insuficiente', 'no_aplica', 'otro']
const rotulo = (s: string) => s.replace(/_/g, ' ')
const fecha = (s: string) => new Date(s).toLocaleString('es-CO')

export default function TableroTicketsPage() {
  const [vista, setVista] = useState<Pestaña>('abiertos')
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [resumen, setResumen] = useState<ResumenTickets | null>(null)
  const [niveles, setNiveles] = useState<NivelSla[]>([])
  const [detalle, setDetalle] = useState<Ticket | null>(null)
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [tipo, setTipo] = useState<TipoTrabajo>('soporte')
  const [razon, setRazon] = useState<RazonRechazo>('duplicado')
  const [motivo, setMotivo] = useState('')
  const [rechazando, setRechazando] = useState(false)
  const [entrega, setEntrega] = useState<Ticket | null>(null)
  const [horasEntrega, setHorasEntrega] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    if (vista === 'horas') return
    try {
      const [lista, totales, sla] = await Promise.all([ticketsApi.listar({ vista, desde: desde || undefined, hasta: hasta || undefined, search: search || undefined, page, pageSize: vista === 'abiertos' ? 100 : 25 }), ticketsApi.resumen(), ticketsApi.sla()])
      setTickets(lista.data); setTotalPages(lista.pagination ? Math.max(1, Math.ceil(lista.pagination.total / lista.pagination.pageSize)) : 1); setResumen(totales); setNiveles(sla); setError('')
    } catch { setError('No se pudieron cargar los tickets.') }
  }, [vista, desde, hasta, search, page])
  useEffect(() => { void cargar() }, [cargar])
  // Tickets nuevos o movidos por otros aparecen solos: consulta cada 10 s (y al volver a la pestaña) sin tocar la pantalla si hay un ticket abierto.
  useEffect(() => {
    const refrescar = () => { if (!document.hidden && !detalle && !entrega) void cargar() }
    const t = setInterval(refrescar, 10_000)
    document.addEventListener('visibilitychange', refrescar)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', refrescar) }
  }, [cargar, detalle, entrega])
  useEffect(() => { setRechazando(false) }, [detalle?.id])

  const ejecutar = async (accion: () => Promise<unknown>) => {
    setOcupado(true); setError('')
    try { await accion(); setDetalle(null); setRechazando(false); await cargar(); window.dispatchEvent(new Event('tickets:actualizar')) }
    catch { setError('No se pudo completar la acción. Revisa el estado del ticket e intenta de nuevo.') }
    finally { setOcupado(false) }
  }
  const alSoltar = (result: DropResult) => {
    if (!result.destination) return
    const ticket = tickets.find(t => String(t.id) === result.draggableId)
    const destino = result.destination.droppableId as PipelineTicket
    if (!ticket || ticket.pipeline_estado === destino) return
    if (ticket.pipeline_estado === 'sin_tomar' && destino === 'tomado') void ejecutar(() => ticketsApi.tomar(ticket.id, tipo))
    else if (siguiente[ticket.pipeline_estado] === destino && destino === 'listo') prepararEntrega(ticket)
    else if (siguiente[ticket.pipeline_estado] === destino) void ejecutar(() => ticketsApi.mover(ticket.id, destino))
    else setError('Solo puedes mover un ticket a la siguiente etapa. Para cerrar uno listo, usa el botón de detalle.')
  }
  const prepararEntrega = (ticket: Ticket) => { setEntrega(ticket); const horas = ticket.horas_invertidas ?? horasAuto(ticket); setHorasEntrega(horas > 0 ? String(horas) : ''); setError('') }
  const confirmarEntrega = () => {
    if (!entrega) return
    const horas = Number(horasEntrega)
    if (horasEntrega.trim() && (!Number.isFinite(horas) || horas <= 0 || horas > 99999.99)) { setError('Ingresa horas invertidas mayores que cero.'); return }
    void ejecutar(() => ticketsApi.mover(entrega.id, 'listo', horasEntrega.trim() ? horas : undefined)).then(() => setEntrega(null))
  }
  const exportar = async () => {
    if (vista === 'horas') return
    const datos: Ticket[] = []
    let pagina = 1
    let paginas = 1
    do {
      const resultado = await ticketsApi.listar({ vista, desde: desde || undefined, hasta: hasta || undefined, search: search || undefined, page: pagina, pageSize: 100 })
      datos.push(...resultado.data)
      paginas = resultado.pagination?.totalPages ?? 1
      pagina++
    } while (pagina <= paginas)
    await descargarExcel(`tickets_${vista}_${new Date().toISOString().slice(0, 10)}`, [{ nombre: 'Tickets', columnas: [
    { titulo: 'ID', clave: 'id' }, { titulo: 'Creado', clave: 'creado' }, { titulo: 'Categoría', clave: 'categoria' }, { titulo: 'Título', clave: 'titulo', ancho: 36 },
    { titulo: 'Descripción', clave: 'descripcion', ancho: 60 }, { titulo: 'Reportado por', clave: 'reportante', ancho: 28 }, { titulo: 'Prioridad', clave: 'prioridad' },
    { titulo: 'Estado', clave: 'estado' }, { titulo: 'Etapa', clave: 'etapa' }, { titulo: 'Tipo de trabajo', clave: 'tipo' }, { titulo: 'Razón de descarte', clave: 'razon' }, { titulo: 'Motivo de descarte', clave: 'motivo', ancho: 45 },
  ], filas: datos.map(t => ({ id: t.id, creado: fecha(t.created_at), categoria: t.categoria, titulo: t.titulo, descripcion: t.descripcion, reportante: t.reportado_por_nombre, prioridad: t.prioridad, estado: etiquetaEstado(t.estado, t.pipeline_estado), etapa: t.pipeline_estado, tipo: t.tipo_trabajo, razon: t.razon_rechazo, motivo: t.motivo_rechazo })) }])
  }

  const abrirDetalle = (ticket: Ticket) => {
    setDetalle(ticket)
    ticketsApi.detalle(ticket.id).then(data => setDetalle(actual => actual?.id === ticket.id ? data : actual)).catch(() => {})
  }
  const tarjeta = (ticket: Ticket) => <button type="button" onClick={() => abrirDetalle(ticket)} className="w-full rounded-lg border bg-card p-3 text-left shadow-sm hover:border-primary"><span className="text-xs text-muted-foreground">INC-{String(ticket.id).padStart(6, '0')} · {ticket.prioridad} · Nivel {nivelDe(ticket.prioridad)}</span><p className="font-semibold">{ticket.titulo}</p><p className="line-clamp-2 text-xs text-muted-foreground">{ticket.descripcion}</p><p className="mt-2 text-xs">{ticket.reportado_por_nombre}</p>{vista === 'abiertos' && <p className="mt-2 flex justify-between text-xs"><span>{Math.max(0, Math.floor((Date.now() - new Date(ticket.created_at).getTime()) / 86400000))} días</span><span className={estadoSla(ticket, niveles).estado === 'Volado' ? 'text-destructive' : 'text-muted-foreground'}>{estadoSla(ticket, niveles).estado}</span></p>}</button>
  return <div className="space-y-5 p-4 lg:p-8">
    <div className="flex flex-wrap items-center justify-between gap-3">
    <Pestanas value={vista} onChange={v => { setVista(v); setPage(1); setDetalle(null) }} items={vistas.map(v => ({ id: v, etiqueta: nombres[v], contador: v === 'horas' ? undefined : resumen?.[v] ?? 0 }))} />
    <div className="flex items-center gap-2"><BotonExcelDatos exportar={exportar} disabled={!tickets.length} /><Button variant="outline" onClick={() => void cargar()}>Actualizar</Button></div>
    </div>
    {vista === 'horas' ? <InformeHorasTickets /> : <>
    <div className="flex flex-wrap gap-3"><label className="text-sm">Desde <input type="date" value={desde} onChange={e => { setDesde(e.target.value); setPage(1) }} className="rounded border bg-background p-2" /></label><label className="text-sm">Hasta <input type="date" value={hasta} onChange={e => { setHasta(e.target.value); setPage(1) }} className="rounded border bg-background p-2" /></label><input aria-label="Buscar tickets" placeholder="Buscar título, descripción o reportante" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} className="min-w-64 flex-1 rounded border bg-background p-2 text-sm" /></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {vista === 'abiertos' ? <DragDropContext onDragEnd={alSoltar}><div className="flex gap-3 overflow-x-auto pb-3">{columnas.map(columna => <div key={columna} className="w-64 shrink-0 rounded-xl bg-muted/60 p-2"><h2 className="mb-3 px-1 text-sm font-bold capitalize">{rotulo(columna)} ({resumen?.pipeline?.[columna] ?? tickets.filter(t => t.pipeline_estado === columna).length})</h2><DroppableContent columna={columna} tickets={tickets.filter(t => t.pipeline_estado === columna)} tarjeta={tarjeta} /></div>)}</div></DragDropContext> : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{tickets.map(t => <div key={t.id}>{tarjeta(t)}</div>)}</div>}
    {!tickets.length && !error && <p className="rounded border p-6 text-sm text-muted-foreground">No hay tickets en esta vista.</p>}
    {totalPages > 1 && <div className="flex items-center gap-2"><Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button><span>{page} / {totalPages}</span><Button variant="outline" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Siguiente</Button></div>}
    {detalle && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onMouseDown={e => { if (e.target === e.currentTarget) setDetalle(null) }}><div role="dialog" aria-modal="true" aria-label={`Ticket ${detalle.id}`} className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-xl bg-card p-5">
      <div className="flex justify-between gap-3"><h2 className="text-xl font-bold">INC-{String(detalle.id).padStart(6, '0')} · {detalle.titulo}</h2><button aria-label="Cerrar detalle" onClick={() => setDetalle(null)}>✕</button></div>
      <InfoTicket ticket={detalle} />
      {detalle.estado !== 'rechazado' && detalle.pipeline_estado !== 'cerrado' && detalle.estado !== 'solucionado' && <div className="space-y-3"><div className="flex flex-wrap items-center gap-2">{detalle.pipeline_estado === 'sin_tomar' ? <><select value={tipo} onChange={e => setTipo(e.target.value as TipoTrabajo)} className="rounded border bg-background p-2"><option value="soporte">Soporte</option><option value="adicional">Adicional</option><option value="otro">Otro</option></select><Button disabled={ocupado} onClick={() => void ejecutar(() => ticketsApi.tomar(detalle.id, tipo))}>Tomar ticket</Button></> : siguiente[detalle.pipeline_estado] && <Button disabled={ocupado} onClick={() => siguiente[detalle.pipeline_estado] === 'listo' ? prepararEntrega(detalle) : void ejecutar(() => ticketsApi.mover(detalle.id, siguiente[detalle.pipeline_estado]!))}>Avanzar a {rotulo(siguiente[detalle.pipeline_estado]!)}</Button>}<Button variant="destructive" disabled={ocupado} onClick={() => setRechazando(true)}>Descartar</Button></div>{rechazando && <div ref={el => el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })} className="space-y-2 rounded border p-3"><label className="block text-sm">Razón <select value={razon} onChange={e => setRazon(e.target.value as RazonRechazo)} className="ml-2 rounded border bg-background p-2">{razones.map(r => <option key={r} value={r}>{rotulo(r)}</option>)}</select></label><textarea autoFocus value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Motivo del descarte" className="w-full rounded border bg-background p-2" /><Button disabled={ocupado || !motivo.trim()} onClick={() => void ejecutar(() => ticketsApi.rechazar(detalle.id, razon, motivo.trim()))}>Confirmar descarte</Button></div>}</div>}
    </div></div>}
    {entrega && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4"><div role="dialog" aria-modal="true" aria-label="Registrar horas invertidas" className="w-full max-w-sm space-y-3 rounded-xl bg-card p-5"><h2 className="font-semibold">Registrar horas invertidas</h2><p className="text-sm text-muted-foreground">Tiempo hábil desde que se tomó el ticket. Puedes corregirlo.</p><input aria-label="Horas invertidas" type="number" min="0.01" step="0.01" value={horasEntrega} onChange={e => setHorasEntrega(e.target.value)} className="w-full rounded border bg-background p-2" /><div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setEntrega(null)}>Cancelar</Button><Button disabled={ocupado} onClick={confirmarEntrega}>Guardar y pasar a Listo</Button></div></div></div>}
    </>}
  </div>
}

function DroppableContent({ columna, tickets, tarjeta }: { columna: PipelineTicket; tickets: Ticket[]; tarjeta: (ticket: Ticket) => React.ReactNode }) {
  return <Droppable droppableId={columna}>{provided => <div ref={provided.innerRef} {...provided.droppableProps} className="min-h-24 space-y-2">{tickets.map((ticket, index) => <Draggable draggableId={String(ticket.id)} index={index} key={ticket.id}>{drag => <div ref={drag.innerRef} {...drag.draggableProps} {...drag.dragHandleProps}>{tarjeta(ticket)}</div>}</Draggable>)}{provided.placeholder}</div>}</Droppable>
}
