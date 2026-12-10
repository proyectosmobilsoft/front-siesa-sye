import type { ReactNode } from 'react'
import { Campo, claseControl, fecha, numero, Titulo } from '../comun'
import type { EquipoOpcion, Opcion } from '@/api/maquinariaMtto'
export { Campo, claseControl, claseBoton, claseSecundario, fecha, numero, Titulo, EstadoCarga, hoy, mensajeError } from '../comun'
export const nombreEquipo = (e: EquipoOpcion) => `${e.placa || e.serie || `EQ ${e.id}`} · ${e.categoria || 'Equipo'}`
export function Seleccion({ etiqueta, valor, cambiar, opciones, requerido = false }: { etiqueta: string; valor: string; cambiar: (v: string) => void; opciones: Opcion[]; requerido?: boolean }) {
  return <Campo etiqueta={etiqueta}><select className={claseControl} value={valor} required={requerido} onChange={e => cambiar(e.target.value)}><option value="">Selecciona…</option>{opciones.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></Campo>
}
export function Tabla({ titulos, children, vacio }: { titulos: string[]; children: ReactNode; vacio?: boolean }) {
  return <div className="nu-card overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead><tr>{titulos.map(t => <th key={t} className="p-3">{t}</th>)}</tr></thead><tbody className="[&_tr]:border-t [&_td]:p-3">{children}</tbody></table>{vacio && <p className="p-5 text-sm text-muted-foreground">No hay registros para mostrar.</p>}</div>
}
export function Fechas({ desde, hasta, setDesde, setHasta }: { desde: string; hasta: string; setDesde: (v: string) => void; setHasta: (v: string) => void }) {
  return <><Campo etiqueta="Desde"><input className={claseControl} type="date" value={desde} onChange={e => setDesde(e.target.value)} /></Campo><Campo etiqueta="Hasta"><input className={claseControl} type="date" min={desde} value={hasta} onChange={e => setHasta(e.target.value)} /></Campo></>
}
export function Pagina({ titulo, descripcion, accion, children }: { titulo: string; descripcion: string; accion?: ReactNode; children: ReactNode }) {
  return <main className="nu mx-auto max-w-7xl space-y-5 p-5"><Titulo titulo={titulo} descripcion={descripcion} accion={accion} />{children}</main>
}
export function Valor({ valor }: { valor: unknown }) { return <>{valor == null || valor === '' ? '—' : typeof valor === 'number' ? numero(valor) : typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}/.test(valor) ? fecha(valor) : String(valor)}</> }
