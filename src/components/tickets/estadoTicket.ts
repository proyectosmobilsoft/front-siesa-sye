import type { EstadoTicket, PipelineTicket } from '@/api/tickets'

export function etiquetaEstado(estado: EstadoTicket, pipeline: PipelineTicket) {
  if (estado === 'rechazado') return 'Descartado'
  if (estado === 'solucionado' || pipeline === 'cerrado') return 'Resuelto'
  if (pipeline === 'sin_tomar') return 'Recibido'
  if (pipeline === 'listo') return 'Listo'
  return 'En atención'
}
