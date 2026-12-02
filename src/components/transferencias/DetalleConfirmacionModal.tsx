import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { transferenciasConfirmacionApi, type DetalleConfirmacion, type TransferenciaDelRecaudo } from '@/api/transferenciasConfirmacion'
import { usePermiso } from '@/hooks/usePermiso'
import { Modal } from '@/components/ui/modal'
import { Receipt, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatters } from '@/utils/formatters'
import { validarSoportes } from './soportes'
import { ZonaSoportes } from './ZonaSoportes'
import { SoporteProtegido } from './SoporteProtegido'
import { Cargando } from '@/components/ui/cargando'
import { duracion } from './tiempos'
import { facturaTexto, medioTexto, resumenPayload } from './payload'

const errorMensaje = (error: unknown) => (error as { response?: { data?: { message?: string } }; message?: string }).response?.data?.message || (error as Error).message || 'No se pudo completar la operación'
type Accion = 'aprobar' | 'rechazar' | 'anular' | 'reintentar' | null
export function DetalleConfirmacionModal({ id, onClose, onSaved }: { id: number; onClose: () => void; onSaved: (message: string, keepOpen?: boolean) => void }) {
  const { puede, P, sesion } = usePermiso()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [accion, setAccion] = useState<Accion>(null)
  const [valor, setValor] = useState('')
  const [motivo, setMotivo] = useState('')
  // Saldo a favor: cuánto se toma de cada anticipo / nota crédito del cliente (rowid_sa → valor escrito)
  const [elegidos, setElegidos] = useState<Record<number, string>>({})
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [resultado, setResultado] = useState('')
  const detalle = useQuery({ queryKey: ['transferencias-confirmacion', 'detalle', id], queryFn: () => transferenciasConfirmacionApi.detalle(id) })
  const row = detalle.data
  const esSaldo = row?.tipo === 'SALDO'
  const saldo = useQuery({ queryKey: ['transferencias-confirmacion', 'saldo-cliente', row?.rowid_tercero], queryFn: () => transferenciasConfirmacionApi.saldoCliente(row!.rowid_tercero), enabled: esSaldo && row?.estado === 'PENDIENTE' })
  const puedeAprobar = puede(P.APROBAR_TRANSFERENCIA)
  const anticiposElegidos = Object.entries(elegidos).map(([sa, v]) => ({ rowid_sa: Number(sa), valor: Number(v) })).filter(a => a.valor > 0)
  const sumaElegidos = anticiposElegidos.reduce((n, a) => n + a.valor, 0)
  const puedeAnular = row && (row.created_by_usuario === sesion?.usuario || puedeAprobar)
  const ejecutar = async () => {
    if (!row || !accion) return
    if (accion === 'aprobar' && esSaldo && !(sumaElegidos > 0)) { setError('Elige de qué anticipo o saldo a favor se toma el valor (escribe cuánto tomar en cada documento).'); return }
    if (accion === 'aprobar' && row.tiene_payload && !esSaldo && !(Number(valor) > 0)) { setError('Ingresa un valor mayor que cero.'); return }
    if (accion === 'rechazar' && motivo.trim().length < 5) { setError('El motivo debe tener al menos 5 caracteres.'); return }
    setSaving(true); setError('')
    try {
      if (accion === 'aprobar' || accion === 'reintentar') {
        const response = accion === 'aprobar' ? await transferenciasConfirmacionApi.aprobar(id, esSaldo ? sumaElegidos : row.tiene_payload ? Number(valor) : undefined, true, esSaldo ? anticiposElegidos : undefined) : await transferenciasConfirmacionApi.reintentarRc(id, true)
        if (row.tiene_payload) {
          const actualizado = await detalle.refetch()
          const numero = actualizado.data?.rc_numero || response.data?.rc_numero
          setAccion(null)
          setResultado(numero ? `RC ${numero} creado correctamente.` : 'RC creado correctamente.')
          onSaved(numero ? `RC ${numero} creado correctamente` : 'RC creado correctamente', true)
          return
        }
      }
      if (accion === 'rechazar') await transferenciasConfirmacionApi.rechazar(id, motivo.trim(), true)
      if (accion === 'anular') await transferenciasConfirmacionApi.anular(id, true)
      onSaved(esSaldo ? { aprobar: 'Saldo aprobado', rechazar: 'Solicitud de saldo rechazada', anular: 'Solicitud de saldo anulada', reintentar: 'RC creado' }[accion] : { aprobar: 'Transferencia aprobada', rechazar: 'Transferencia rechazada', anular: 'Transferencia anulada', reintentar: 'RC creado' }[accion])
    } catch (e) { setError(errorMensaje(e)); await detalle.refetch(); void queryClient.invalidateQueries({ queryKey: ['transferencias-confirmacion', 'lista'] }); void queryClient.invalidateQueries({ queryKey: ['transferencias-confirmacion', 'resumen'] }) } finally { setSaving(false) }
  }
  const [quitando, setQuitando] = useState<number | null>(null)
  const quitarSoporte = async (soporteId: number) => {
    setSaving(true); setError('')
    try {
      await transferenciasConfirmacionApi.eliminarSoporte(id, soporteId, true)
      setQuitando(null)
      await detalle.refetch()
      void queryClient.invalidateQueries({ queryKey: ['transferencias-confirmacion', 'lista'] })
    } catch (e) { setError(errorMensaje(e)) } finally { setSaving(false) }
  }
  const subir = async () => {
    const validation = validarSoportes(files, row?.soportes.length ?? 0)
    if (validation) { setError(validation); return }
    if (!files.length) { setError('Selecciona al menos un soporte.'); return }
    setSaving(true); setError('')
    try { await transferenciasConfirmacionApi.agregarSoportes(id, files, true); onSaved('Soportes agregados') }
    catch (e) { setError(errorMensaje(e)) } finally { setSaving(false) }
  }
  return <Modal isOpen onClose={() => { if (!saving) onClose() }} title={`Confirmación #${id}`} className="max-w-2xl">
    {detalle.isLoading && <Cargando compacto texto="Cargando detalle" />}
    {detalle.isError && <p role="alert" className="text-sm text-destructive">{errorMensaje(detalle.error)}</p>}
    {row && <div className="space-y-5 text-sm">
      {resultado && <p role="status" className="rounded-lg border border-green-500/30 p-3 text-green-700 dark:text-green-400">{resultado}</p>}
      <div className="space-y-3">
        <div className="flex flex-wrap items-start gap-2">
              {row.estado === 'PENDIENTE' && puedeAprobar && <div className="flex gap-2"><Button onClick={() => { setAccion('aprobar'); setValor(esSaldo ? String(Number(row.valor_declarado) || Number(row.valor) || '') : String(row.valor)); setError('') }}>{row.tiene_payload ? 'Aprobar y crear RC' : 'Aprobar'}</Button><Button variant="destructive" onClick={() => { setAccion('rechazar'); setError('') }}>Rechazar</Button></div>}
              {row.estado === 'APROBADA' && row.tiene_payload && row.rc_error && puedeAprobar && <Button onClick={() => { setAccion('reintentar'); setError('') }}>Reintentar RC</Button>}
              {(row.estado === 'PENDIENTE' || row.estado === 'APROBADA') && puedeAnular && <Button variant="outline" onClick={() => { setAccion('anular'); setError('') }}>Anular</Button>}
        </div>
      {accion && <div className="space-y-3 rounded-lg border border-border p-3"><h3 className="font-semibold">{accion === 'aprobar' ? 'Confirmar aprobación' : accion === 'rechazar' ? 'Confirmar rechazo' : accion === 'reintentar' ? 'Confirmar reintento de RC' : 'Confirmar anulación'}</h3>
        {(accion === 'aprobar' || accion === 'reintentar') && row.tiene_payload && <p>Se creará el RC a nombre de {row.conductor_nombre || 'el conductor'} con fecha y hora de ahora.</p>}
        {accion === 'aprobar' && esSaldo && <p>Se aprobará un saldo a favor de <strong className="tabular-nums">{formatters.currency(sumaElegidos)}</strong> tomado de {anticiposElegidos.length} documento(s).</p>}
        {accion === 'aprobar' && !esSaldo && (row.tiene_payload ? <label className="block space-y-1">Valor informativo aprobado<Input type="number" min="0.01" step="0.01" className="text-right tabular-nums" value={valor} onChange={e => setValor(e.target.value)} /></label> : <p>¿Aceptar la transferencia por {formatters.currency(Number(row.valor) || 0)}? El conductor podrá finalizar el recaudo cuando todas sus transferencias estén aprobadas.</p>)}
        {accion === 'rechazar' && <label className="block space-y-1">Motivo (mínimo 5 caracteres)<textarea value={motivo} onChange={e => setMotivo(e.target.value)} rows={3} className="w-full rounded-md border border-input bg-background p-2" /></label>}
        <div className="flex gap-2"><Button onClick={() => void ejecutar()} disabled={saving}>Confirmar</Button><Button variant="outline" onClick={() => setAccion(null)} disabled={saving}>Cancelar</Button></div>
      </div>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      </div>
      {esSaldo && <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
        <h3 className="font-semibold">Solicitud de saldo a favor</h3>
        <p className="text-xs text-muted-foreground">El conductor quiere aplicar <strong>{formatters.currency(Number(row.valor_declarado) || Number(row.valor) || 0)}</strong> del saldo a favor del cliente como medio de pago.{row.estado === 'PENDIENTE' && puedeAprobar ? ' Escribe cuánto tomar de cada anticipo (puede ser de uno solo).' : ''}</p>
        {saldo.isLoading && <Cargando compacto texto="Consultando saldo del cliente en SIESA" />}
        {saldo.isError && <p role="alert" className="text-sm text-destructive">{errorMensaje(saldo.error)}</p>}
        {saldo.data && (saldo.data.documentos.length ? <>
          <ul className="mt-2 space-y-1">{saldo.data.documentos.map(d => <li key={d.rowid_sa} className="flex items-center justify-between gap-3 border-b border-border py-1"><span>{d.documento}{d.anticipo ? ' · anticipo' : ''} <span className="text-xs text-muted-foreground">C.O. {d.id_co} · {formatters.dateOnly(d.fecha)}</span></span><span className="flex items-center gap-2"><span className="tabular-nums">{formatters.currency(Number(d.saldo))}</span>{row.estado === 'PENDIENTE' && puedeAprobar && <Input type="number" min="0" max={Number(d.saldo)} step="0.01" placeholder="Tomar" aria-label={`Valor a tomar de ${d.documento}`} className="h-8 w-28 text-right tabular-nums" value={elegidos[d.rowid_sa] ?? ''} onChange={e => setElegidos(a => ({ ...a, [d.rowid_sa]: e.target.value }))} />}</span></li>)}</ul>
          <p className="mt-2">Saldo a favor total: <strong className="tabular-nums">{formatters.currency(saldo.data.total)}</strong>{row.estado === 'PENDIENTE' && puedeAprobar && <> · A tomar: <strong className="tabular-nums">{formatters.currency(sumaElegidos)}</strong></>}</p></> : <p className="mt-2 text-sm">El cliente no tiene saldo a favor en SIESA.</p>)}
      </div>}
      <div className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
        <p><span className="block text-xs text-muted-foreground">Cliente</span><strong>{row.razon_social}</strong><span className="block text-xs">NIT {row.nit}</span></p>
        <p><span className="block text-xs text-muted-foreground">Valor</span><strong className="tabular-nums">{formatters.currency(Number(row.valor) || 0)}</strong></p>
        <p><span className="block text-xs text-muted-foreground">Fecha de transferencia</span>{formatters.dateOnly(row.fecha_transferencia)}</p>
        {!esSaldo && <p><span className="block text-xs text-muted-foreground">Cuenta destino</span>{row.cuenta_nombre ? <><strong>{row.cuenta_nombre}</strong><span className="block text-xs text-muted-foreground">Cód. {row.id_cta_bancaria}</span></> : row.id_cta_bancaria}</p>}
        {!esSaldo && <p><span className="block text-xs text-muted-foreground">Referencia</span>{row.referencia || '—'}</p>}
        <p><span className="block text-xs text-muted-foreground">C.O.</span>{row.id_co || '—'}</p>
        {row.conductor_id != null && <p><span className="block text-xs text-muted-foreground">Conductor</span>{row.conductor_nombre || '—'}</p>}
        {row.observacion && <p className="sm:col-span-2"><span className="block text-xs text-muted-foreground">Observación</span>{row.observacion}</p>}
      </div>
      {row.tiene_payload && <div className="rounded-lg border border-border p-3"><h3 className="font-semibold">Datos del recibo</h3><p>Cliente: {typeof resumenPayload(row)?.cliente === 'string' ? resumenPayload(row)?.cliente as string : row.razon_social}</p><p>Valor: {formatters.currency(Number(resumenPayload(row)?.valor ?? row.valor))}</p><p>Facturas: {resumenPayload(row)?.facturas?.map(facturaTexto).join(', ') || '—'}</p><p>Medios: {resumenPayload(row)?.medios?.map(medioTexto).join(', ') || '—'}</p></div>}
      <div><h3 className="font-semibold">Facturas</h3>{row.facturas.length ? <ul className="mt-1 space-y-1">{row.facturas.map(f => <li key={f.rowid_sa} className="flex justify-between gap-3 border-b border-border py-1"><span>{f.documento}</span><span className="tabular-nums">Saldo {formatters.currency(Number(f.saldo) || 0)}</span></li>)}</ul> : <p className="text-muted-foreground">Sin facturas asociadas.</p>}</div>
      {!esSaldo && <div><h3 className="font-semibold">Soportes</h3><div className="mt-2 grid gap-2 sm:grid-cols-3">{row.soportes.map(s => <div key={s.id} className="space-y-1">
        <SoporteProtegido url={s.url} mime={s.mime} nombre={s.nombre_original} variante="tarjeta" />
        {row.estado === 'PENDIENTE' && row.soportes.length > 1 && (quitando === s.id
          ? <div className="flex items-center justify-center gap-1 text-xs"><Button size="sm" variant="destructive" className="h-7 px-2 text-xs" disabled={saving} onClick={() => void quitarSoporte(s.id)}>Sí, quitar</Button><Button size="sm" variant="outline" className="h-7 px-2 text-xs" disabled={saving} onClick={() => setQuitando(null)}>No</Button></div>
          : <Button size="sm" variant="ghost" className="h-7 w-full gap-1 text-xs text-muted-foreground hover:text-destructive" disabled={saving} onClick={() => setQuitando(s.id)}><Trash2 className="h-3.5 w-3.5" /> Quitar</Button>)}
      </div>)}</div>{row.estado === 'PENDIENTE' && <p className="mt-1 text-xs text-muted-foreground">Si pegaste un soporte equivocado, quítalo mientras la solicitud esté pendiente. Una vez aprobada ya no se puede.</p>}</div>}
      <TransferenciasDelRecaudo row={row} />
      <div className="rounded-lg bg-muted/50 p-3"><h3 className="font-semibold">Trazabilidad</h3><p>Enviado por {row.conductor_nombre || row.created_by_usuario} el {formatters.dateTime(row.created_at)}</p>
        {row.revisado_at && <p>{row.estado === 'RECHAZADA' ? 'Rechazado' : 'Aprobado'} por {row.revisado_by_usuario || '—'} el {formatters.dateTime(row.revisado_at)}</p>}
        {row.segundos_espera != null && <p>Duración de espera: {duracion(row.segundos_espera)}</p>}
        {row.motivo_rechazo && <p>Motivo: {row.motivo_rechazo}</p>}
        {row.rc_creado_at && <p>{row.rc_numero ? <>Usada en el <strong>RC {row.rc_numero}</strong></> : row.estado === 'USADA' ? 'Usada en un RC (el número no quedó registrado)' : 'RC'} creado el {formatters.dateTime(row.rc_creado_at)}</p>}
        {row.rc_error && <p role="alert" className="text-destructive">Error al crear RC: {row.rc_error}</p>}
        {row.usado_at && !row.rc_creado_at && <p>Usado en RC {row.rc_numero || '—'} el {formatters.dateTime(row.usado_at)}</p>}
      </div>
      {row.estado === 'APROBADA' && !row.tiene_payload && !esSaldo && puede(P.CREAR_RECIBO_CAJA) && <div className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
        <p className="min-w-0 flex-1 text-sm">Esta transferencia está aprobada y todavía no tiene recibo de caja.</p>
        <Button size="sm" className="gap-1.5" onClick={() => { onClose(); navigate(`/tesoreria/recibo-caja?nuevo=1&nit=${encodeURIComponent(String(row.nit ?? ''))}`) }}><Receipt className="h-4 w-4" /> Hacer recibo de caja</Button>
      </div>}
      {row.estado === 'PENDIENTE' && !esSaldo && <div className="space-y-2">
        <h3 className="font-semibold">Agregar soportes</h3>
        <ZonaSoportes archivos={files} disabled={saving} ayuda={`Se permiten hasta ${Math.max(0, 10 - row.soportes.length)} más (máximo 10 en total).`}
          onAgregar={nuevos => { const mensaje = validarSoportes(nuevos, row.soportes.length + files.length); if (mensaje) { setError(mensaje); return } setError(''); setFiles(prev => [...prev, ...nuevos]) }}
          onQuitar={i => setFiles(prev => prev.filter((_, index) => index !== i))} />
        {files.length > 0 && <Button size="sm" variant="outline" disabled={saving} onClick={() => void subir()}>Subir {files.length} soporte(s)</Button>}
      </div>}
    </div>}
  </Modal>
}

const ETIQUETA_ESTADO: Record<string, string> = { PENDIENTE: 'Pendiente', APROBADA: 'Aprobada', RECHAZADA: 'Rechazada', ANULADA: 'Anulada', EN_USO: 'En uso', USADA: 'Usada' }
const CLASE_ESTADO: Record<string, string> = {
  PENDIENTE: 'bg-amber-500/10 text-amber-700 dark:text-amber-400', APROBADA: 'bg-green-500/10 text-green-700 dark:text-green-400',
  USADA: 'bg-blue-500/10 text-blue-700 dark:text-blue-400', EN_USO: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  RECHAZADA: 'bg-red-500/10 text-red-700 dark:text-red-400', ANULADA: 'bg-muted text-muted-foreground',
}

/**
 * Todas las transferencias de este recaudo (puede haber varias, incluso a bancos distintos), con su estado y, si ya hay RC,
 * el RC. Junta las del mismo RC con las que el conductor pidió para las mismas facturas, así aparecen aunque una haya sido
 * rechazada o anulada y aunque todavía no exista el RC.
 */
function TransferenciasDelRecaudo({ row }: { row: DetalleConfirmacion }) {
  const otras = new Map<number, TransferenciaDelRecaudo>()
  for (const o of row.rc_relacionadas ?? []) otras.set(o.id, { ...o, estado: 'USADA', created_at: row.created_at, rc_numero: row.rc_numero })
  for (const o of row.del_mismo_recaudo ?? []) otras.set(o.id, o)
  if (otras.size === 0) return null
  const todas: TransferenciaDelRecaudo[] = [{ id: row.id, valor: row.valor, estado: row.estado, id_cta_bancaria: row.id_cta_bancaria, cuenta_nombre: row.cuenta_nombre, fecha_transferencia: row.fecha_transferencia, created_at: row.created_at, revisado_by_usuario: row.revisado_by_usuario, revisado_at: row.revisado_at, motivo_rechazo: row.motivo_rechazo, rc_numero: row.rc_numero }, ...otras.values()]
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id)
  const vigentes = todas.filter(t => t.estado !== 'RECHAZADA' && t.estado !== 'ANULADA')
  const total = vigentes.reduce((suma, t) => suma + (Number(t.valor) || 0), 0)
  const bancos = new Set(vigentes.map(t => t.cuenta_nombre || t.id_cta_bancaria))
  return (
    <div className="rounded-lg border border-border p-3">
      <h3 className="font-semibold">Transferencias de este recaudo ({todas.length})</h3>
      <p className="text-xs text-muted-foreground">El mismo conductor las pidió para este cliente y estas mismas facturas. Pueden ir a bancos distintos y se usan juntas en un solo RC.</p>
      <ul className="mt-2 space-y-1.5">
        {todas.map(t => (
          <li key={t.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-1.5 ${t.id === row.id ? 'bg-primary/5 ring-1 ring-primary/30' : 'bg-muted/30'}`}>
            <span className="font-medium">#{t.id}{t.id === row.id && <span className="ml-1 text-[11px] font-normal text-primary">(esta)</span>}</span>
            <span className="min-w-0 flex-1 truncate">{t.cuenta_nombre || t.id_cta_bancaria}</span>
            <span className="font-semibold tabular-nums">{formatters.currency(Number(t.valor) || 0)}</span>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${CLASE_ESTADO[t.estado] ?? ''}`}>{ETIQUETA_ESTADO[t.estado] ?? t.estado}{t.rc_numero ? ` · RC ${t.rc_numero}` : ''}</span>
            {t.motivo_rechazo && <span className="basis-full text-xs text-muted-foreground">Motivo: {t.motivo_rechazo}</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm">Total vigente: <strong className="tabular-nums">{formatters.currency(total)}</strong> en {vigentes.length} transferencia(s){bancos.size > 1 ? ` · ${bancos.size} bancos distintos` : ''}</p>
    </div>
  )
}
