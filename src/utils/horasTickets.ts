import type { PrioridadTicket, TicketInforme, NivelSla } from '@/api/tickets'

const DIA = 86_400_000
const HORA = 3_600_000
const COLOMBIA = 5 * HORA
const festivos = new Map<number, Set<string>>()
const fecha = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const trasladar = (ms: number) => { const dia = new Date(ms).getUTCDay(); return dia === 1 ? ms : ms + ((8 - dia) % 7) * DIA }

function pascua(anio: number) {
  const a = anio % 19, b = Math.floor(anio / 100), c = anio % 100
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  return Date.UTC(anio, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1)
}

function festivosDe(anio: number) {
  if (festivos.has(anio)) return festivos.get(anio)!
  const fijos = [[0, 1], [4, 1], [6, 20], [7, 7], [11, 8], [11, 25]]
  const puentes = [[0, 6], [2, 19], [5, 29], [7, 15], [9, 12], [10, 1], [10, 11]]
  const p = pascua(anio)
  const todos = [
    ...fijos.map(([mes, dia]) => Date.UTC(anio, mes, dia)),
    ...puentes.map(([mes, dia]) => trasladar(Date.UTC(anio, mes, dia))),
    p - 3 * DIA, p - 2 * DIA, ...[40, 60, 68].map(d => trasladar(p + d * DIA)),
  ]
  const resultado = new Set(todos.map(fecha))
  festivos.set(anio, resultado)
  return resultado
}

/** Jornada continua de Colombia: lunes a jueves 8:00–17:30 y viernes 8:00–17:00; excluye festivos. */
export function horasHabiles(desde: string | Date, hasta: string | Date = new Date()) {
  const inicio = new Date(desde).getTime(), fin = new Date(hasta).getTime()
  if (!Number.isFinite(inicio) || !Number.isFinite(fin) || fin <= inicio) return 0
  let total = 0
  for (let dia = Math.floor((inicio - COLOMBIA) / DIA) * DIA; dia + COLOMBIA < fin; dia += DIA) {
    const d = new Date(dia), semana = d.getUTCDay()
    if (semana < 1 || semana > 5 || festivosDe(d.getUTCFullYear()).has(fecha(dia))) continue
    const base = dia + COLOMBIA
    total += Math.max(0, Math.min(fin, base + (semana === 5 ? 17 : 17.5) * HORA) - Math.max(inicio, base + 8 * HORA)) / HORA
  }
  return total
}

const redondear = (valor: number) => Math.round((valor + Number.EPSILON) * 100) / 100
export const nivelDe = (prioridad: PrioridadTicket) => prioridad === 'critica' || prioridad === 'alta' ? 1 : prioridad === 'media' ? 2 : 3
export const entregaDe = (ticket: Pick<TicketInforme, 'listo_at' | 'solucionado_at'>) => ticket.listo_at ?? ticket.solucionado_at
export const tiempoRespuesta = (ticket: TicketInforme) => horasHabiles(ticket.created_at, entregaDe(ticket) ?? new Date())
export const horasAuto = (ticket: TicketInforme) => ticket.tomado_at ? redondear(horasHabiles(ticket.tomado_at, entregaDe(ticket) ?? new Date())) : 0
export const horasDe = (ticket: TicketInforme) => ticket.horas_invertidas != null && Number(ticket.horas_invertidas) > 0 ? Number(ticket.horas_invertidas) : horasAuto(ticket)
export function estadoSla(ticket: TicketInforme, niveles: NivelSla[]) {
  const plazo = Number(niveles.find(n => n.nivel === nivelDe(ticket.prioridad))?.horas_habiles ?? [4, 9.4, 28.2][nivelDe(ticket.prioridad) - 1])
  const transcurrido = tiempoRespuesta(ticket)
  return { plazo, transcurrido, estado: transcurrido > plazo ? 'Volado' : !entregaDe(ticket) && transcurrido >= plazo * 0.8 ? 'Por vencer' : 'A tiempo' }
}
