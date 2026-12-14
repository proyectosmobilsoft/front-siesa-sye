import { useCallback, useEffect, useState } from 'react'
import { jsPDF } from 'jspdf'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ticketsApi, type NivelSla, type TicketInforme } from '@/api/tickets'
import { descargarExcel } from '@/utils/exportarExcel'
import { estadoSla, horasDe, nivelDe } from '@/utils/horasTickets'
import { Button } from '@/components/ui/button'

const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })
const fecha = (valor: string | null) => valor ? new Date(valor).toLocaleDateString('es-CO') : '—'
const numero = (valor: number) => valor.toLocaleString('es-CO', { maximumFractionDigits: 2 })

export function InformeHorasTickets() {
  const [desde, setDesde] = useState(`${hoy.slice(0, 8)}01`)
  const [hasta, setHasta] = useState(hoy)
  const [filas, setFilas] = useState<TicketInforme[]>([])
  const [niveles, setNiveles] = useState<NivelSla[]>([])
  const [editando, setEditando] = useState<Record<number, string>>({})
  const [plazos, setPlazos] = useState<Record<number, string>>({})
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(async () => {
    if (!desde || !hasta || desde > hasta) { setError('Selecciona un rango de fechas válido.'); return }
    try {
      const [tickets, sla] = await Promise.all([ticketsApi.informe(desde, hasta), ticketsApi.sla()])
      setFilas(tickets); setNiveles(sla); setError('')
    } catch { setError('No se pudo cargar el informe de horas y servicio.') }
  }, [desde, hasta])
  useEffect(() => { void cargar() }, [cargar])

  const guardarHoras = async (fila: TicketInforme) => {
    const texto = editando[fila.id]
    if (texto === undefined) return
    const horas = Number(texto)
    if (!texto.trim() || !Number.isFinite(horas) || horas <= 0 || horas > 99999.99) { setError('Las horas deben ser mayores que cero.'); return }
    setOcupado(true)
    try { await ticketsApi.actualizarHoras(fila.id, horas); setEditando(actual => { const copia = { ...actual }; delete copia[fila.id]; return copia }); await cargar() }
    catch { setError('No se pudieron guardar las horas.') }
    finally { setOcupado(false) }
  }
  const guardarPlazo = async (nivel: NivelSla) => {
    const texto = plazos[nivel.nivel]
    if (texto === undefined) return
    const horas = Number(texto)
    if (!texto.trim() || !Number.isFinite(horas) || horas <= 0 || horas > 99999.99) { setError('El plazo debe ser mayor que cero.'); return }
    setOcupado(true)
    try { await ticketsApi.actualizarSla(nivel.nivel, horas); await cargar() }
    catch { setError('No se pudo guardar el plazo SLA.') }
    finally { setOcupado(false) }
  }
  const detalle = filas.map(fila => ({ ...fila, horas: horasDe(fila), sla: estadoSla(fila, niveles) }))
  const volados = detalle.filter(fila => fila.sla.estado === 'Volado').length
  const totalHoras = detalle.reduce((suma, fila) => suma + fila.horas, 0)
  const porCategoria = (['soporte', 'mejora', 'otro'] as const).map(categoria => ({
    nombre: categoria === 'otro' ? 'Otros' : categoria === 'mejora' ? 'Mejoras' : 'Soporte',
    horas: detalle.filter(fila => fila.categoria === categoria).reduce((suma, fila) => suma + fila.horas, 0),
  }))
  const exportar = async () => descargarExcel(`informe_horas_${desde}_a_${hasta}`, [{ nombre: 'Horas y servicio', columnas: [
    { titulo: 'Ticket', clave: 'id' }, { titulo: 'Título', clave: 'titulo', ancho: 36 }, { titulo: 'Categoría', clave: 'categoria' },
    { titulo: 'Prioridad', clave: 'prioridad' }, { titulo: 'Nivel SLA', clave: 'nivel' }, { titulo: 'Creado', clave: 'creado' },
    { titulo: 'Entregado', clave: 'entregado' }, { titulo: 'Horas invertidas', clave: 'horas' }, { titulo: 'Respuesta hábil', clave: 'respuesta' },
    { titulo: 'Plazo SLA', clave: 'plazo' }, { titulo: 'Estado SLA', clave: 'estado' },
  ], filas: detalle.map(fila => ({ id: fila.id, titulo: fila.titulo, categoria: fila.categoria, prioridad: fila.prioridad, nivel: nivelDe(fila.prioridad), creado: fecha(fila.created_at), entregado: fecha(fila.listo_at ?? fila.solucionado_at), horas: fila.horas, respuesta: fila.sla.transcurrido, plazo: fila.sla.plazo, estado: fila.sla.estado })) }])
  const exportarPdf = () => {
    const pdf = new jsPDF()
    pdf.setFontSize(16); pdf.text('Informe de horas y servicio', 14, 18)
    pdf.setFontSize(10); pdf.text(`Período: ${desde} a ${hasta}`, 14, 27)
    pdf.text(`Resueltos: ${filas.length}  |  Horas: ${numero(totalHoras)}  |  Volados: ${volados}`, 14, 34)
    let y = 44
    for (const fila of detalle) {
      if (y > 275) { pdf.addPage(); y = 18 }
      pdf.text(`${fila.id} · ${fila.titulo.slice(0, 65)} · ${numero(fila.horas)} h · ${fila.sla.estado}`, 14, y)
      y += 7
    }
    pdf.save(`informe_horas_${desde}_a_${hasta}.pdf`)
  }

  return <section className="space-y-4">
    <div className="flex flex-wrap items-end gap-3"><label className="text-sm">Desde<input type="date" value={desde} onChange={e => setDesde(e.target.value)} className="mt-1 block rounded border bg-background p-2" /></label><label className="text-sm">Hasta<input type="date" value={hasta} onChange={e => setHasta(e.target.value)} className="mt-1 block rounded border bg-background p-2" /></label><Button variant="outline" onClick={() => void cargar()}>Actualizar</Button><Button variant="outline" disabled={!filas.length} onClick={() => void exportar()}>Exportar Excel</Button><Button variant="outline" disabled={!filas.length} onClick={exportarPdf}>Exportar PDF</Button></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-4">{[
      ['Tickets resueltos', String(filas.length)], ['Horas totales', `${numero(totalHoras)} h`],
      ['Dentro de SLA', `${filas.length ? numero((filas.length - volados) * 100 / filas.length) : 0} %`], ['Volados', String(volados)],
    ].map(([titulo, valor]) => <div key={titulo} className="nu-card rounded-xl border p-4"><p className="text-sm text-muted-foreground">{titulo}</p><strong className="text-2xl">{valor}</strong></div>)}</div>
    <div className="nu-card rounded-xl border p-4"><h2 className="mb-3 font-semibold">Horas resueltas por categoría</h2><div className="h-52"><ResponsiveContainer width="100%" height="100%"><BarChart data={porCategoria}><CartesianGrid vertical={false} /><XAxis dataKey="nombre" /><YAxis unit=" h" /><Tooltip formatter={(valor: number) => `${numero(valor)} h`} /><Bar dataKey="horas" name="Horas" fill="var(--primary)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
    <div className="nu-card rounded-xl border p-4"><h2 className="mb-3 font-semibold">Plazos SLA</h2><div className="flex flex-wrap gap-4">{niveles.map(nivel => <label key={nivel.nivel} className="text-sm">Nivel {nivel.nivel} · {nivel.nombre}<span className="flex gap-2"><input aria-label={`Horas del nivel ${nivel.nivel}`} type="number" min="0.01" step="0.01" value={plazos[nivel.nivel] ?? nivel.horas_habiles} onChange={e => setPlazos(actual => ({ ...actual, [nivel.nivel]: e.target.value }))} className="w-24 rounded border bg-background p-2" /><Button disabled={ocupado || plazos[nivel.nivel] === undefined} onClick={() => void guardarPlazo(nivel)}>Guardar</Button></span></label>)}</div></div>
    <div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted"><tr>{['Ticket', 'Categoría', 'Prioridad', 'Nivel', 'Reportado por', 'Tomado por', 'Entregado', 'Horas', 'Respuesta hábil', 'SLA'].map(t => <th key={t} className="p-3">{t}</th>)}</tr></thead><tbody>{detalle.map(fila => <tr key={fila.id} className="border-t"><td className="p-3">INC-{String(fila.id).padStart(6, '0')} · {fila.titulo}</td><td className="p-3">{fila.categoria}</td><td className="p-3">{fila.prioridad}</td><td className="p-3">{nivelDe(fila.prioridad)}</td><td className="p-3">{fila.reportado_por_nombre}</td><td className="p-3">{fila.tomado_por_nombre ?? '—'}</td><td className="p-3">{fecha(fila.listo_at ?? fila.solucionado_at)}</td><td className="p-3"><span className="flex gap-1"><input aria-label={`Horas del ticket ${fila.id}`} type="number" min="0.01" step="0.01" value={editando[fila.id] ?? fila.horas} onChange={e => setEditando(actual => ({ ...actual, [fila.id]: e.target.value }))} className="w-20 rounded border bg-background p-1" /><Button size="sm" disabled={ocupado || editando[fila.id] === undefined} onClick={() => void guardarHoras(fila)}>Guardar</Button></span></td><td className="p-3">{numero(fila.sla.transcurrido)} h</td><td className="p-3">{fila.sla.estado}</td></tr>)}</tbody></table>{!filas.length && <p className="p-5 text-sm text-muted-foreground">No hay tickets entregados en este período.</p>}</div>
  </section>
}
