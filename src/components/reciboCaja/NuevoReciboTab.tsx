import { AlertCircle, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { reciboCajaApi } from '@/api/reciboCaja'
import { transferenciasConfirmacionApi } from '@/api/transferenciasConfirmacion'
import { ZonaSoportes } from '@/components/transferencias/ZonaSoportes'
import { validarSoportes } from '@/components/transferencias/soportes'
import { Link } from 'react-router-dom'
import { maestroCuentasBancariasApi } from '@/api/maestroCuentasBancarias'
import type { Client, ClientsResponse } from '@/api/types'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Select } from '@/components/ui/select'
import { formatters } from '@/utils/formatters'
import { buildRcNotas } from '@/utils/rcNotasBuilder'
import { FALLBACK_RC, armarPayloadRC, elegibleDescuento, parseMonto, redondear, totalesRC, type FacturaRC, type PagoRC, type ParametrosRC, type PayloadRC } from '@/utils/reciboCajaCalculos'
import { ClienteAutocomplete } from './ClienteAutocomplete'
import { FacturasTabla } from './FacturasTabla'
import { MediosPago } from './MediosPago'
import { ResumenRecibo } from './ResumenRecibo'
import { Cargando } from '@/components/ui/cargando'
import { TrasladoDespuesDelRC, type FondosDelRC, type TrasladosHechos } from './TrasladoDespuesDelRC'
import { usePermiso } from '@/hooks/usePermiso'

type MeResponse = { data?: { siesa_rowid?: number | null; siesa_nombre?: string | null }; siesa_rowid?: number | null; siesa_nombre?: string | null }
type FacturaRaw = Record<string, unknown>
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const errorMensaje = (e: unknown) => {
  if (axios.isAxiosError(e) && (!e.response || e.code === 'ECONNABORTED' || e.code === 'ERR_NETWORK')) return 'Se perdió la conexión con el servidor'
  return (e as { response?: { data?: { message?: string; error?: string } }; message?: string }).response?.data?.message ?? (e as { response?: { data?: { error?: string } } }).response?.data?.error ?? (e as Error).message ?? 'Error inesperado'
}
const CAJA_POR_CO: Record<'001' | '002', string> = { '001': '40', '002': '80' }
const coInicial = (activo: string | null) => activo === '001' || activo === '002' ? activo : '001'
const estadoIncierto = (e: unknown) => axios.isAxiosError(e) && (!e.response || e.code === 'ECONNABORTED' || e.code === 'ERR_NETWORK' || [502, 503, 504].includes(e.response.status))
const pausa = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const numero = (v: unknown) => Number(v) || 0
const mapFactura = (r: FacturaRaw): FacturaRC => {
  const doc = String(r.doccruce ?? '')
  const partes = doc.split('-')
  return { rowid: numero(r.rowidsa ?? r.rowid), tipo: partes[0] || String(r.tipo ?? r.idTipoDocto ?? ''), consecutivo: partes[1] || String(r.factura ?? r.consecDocto ?? ''), prefijo: String(r.prefijo ?? partes[0] ?? '').toUpperCase(), saldo: parseMonto(r.saldo), valor: 0, seleccionada: false, idCia: numero(r.f350_id_cia ?? r.idCia) || 1, idCo: String(r.idco ?? '').trim(), condicionPagoId: r.condicion_pago_id ? String(r.condicion_pago_id) : null, condicionPago: r.condicion_pago ? String(r.condicion_pago) : null }
}
const pagoVacio = (codigo: PagoRC['codigo'] = 'EFE'): PagoRC => ({ id: crypto.randomUUID(), codigo, valor: 0, cuenta: '', fechaConsignacion: hoy(), nroTarjeta: '', autorizacion: '', voucher: '' })
const section = 'p-3'
const title = 'text-xs font-semibold uppercase tracking-wider text-muted-foreground'

export function NuevoReciboTab({ onCreated, nitInicial }: { onCreated: () => void; nitInicial?: string }) {
  const queryClient = useQueryClient()
  const sesion = useAuthStore(s => s.sesion)
  const centroOperacionActivo = useAuthStore(s => s.centroOperacionActivo)
  const [busqueda, setBusqueda] = useState('')
  const [cliente, setCliente] = useState<Client | null>(null)
  const [facturas, setFacturas] = useState<FacturaRC[]>([])
  const [pagina, setPagina] = useState(1)
  const [masFacturas, setMasFacturas] = useState(false)
  const [cargandoFacturas, setCargandoFacturas] = useState(false)
  const [descuentos, setDescuentos] = useState<Record<number, number>>({})
  const [descuentosManuales, setDescuentosManuales] = useState<Record<number, number>>({})
  const [cargandoDescuentos, setCargandoDescuentos] = useState(false)
  const [pagos, setPagos] = useState<PagoRC[]>([])
  const [editados, setEditados] = useState<Set<string>>(() => new Set())
  const [observacion, setObservacion] = useState('')
  const [notasManual, setNotasManual] = useState<string | null>(null)
  const [co, setCo] = useState(() => coInicial(centroOperacionActivo))
  const caja = CAJA_POR_CO[co as '001' | '002']
  const [encabezadoManual, setEncabezadoManual] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  // Transferencia sin aprobar todavía: la cajera adjunta el soporte y la manda a aprobación como lo hace el conductor.
  const [soportesEnvio, setSoportesEnvio] = useState<File[]>([])
  const [enviando, setEnviando] = useState(false)
  // Lo que dejó el último RC en la caja, para ofrecer el traslado de fondos (reset() limpia el formulario)
  const [fondos, setFondos] = useState<FondosDelRC | null>(null)
  const [trasladando, setTrasladando] = useState(false)
  const [trasladosHechos, setTrasladosHechos] = useState<TrasladosHechos>({})
  const { puede, P } = usePermiso()
  const [guardando, setGuardando] = useState(false)
  const [verificando, setVerificando] = useState(false)
  const descuentoVersion = useRef(0)
  const facturasVersion = useRef(0)
  const intento = useRef<{ key: string; payload: PayloadRC } | null>(null)
  const me = useQuery({ queryKey: ['auth', 'me', sesion?.id], queryFn: async () => (await apiClient.get<MeResponse>('/auth/me')).data, enabled: !!sesion, retry: false })
  const usuarioSiesa = me.data?.data ?? me.data
  const asociado = !!usuarioSiesa?.siesa_rowid && !!usuarioSiesa?.siesa_nombre?.trim()
  const clientes = useQuery({ queryKey: ['rc', 'clientes', busqueda], queryFn: async () => (await apiClient.get<ClientsResponse>('/clients', { params: { search: busqueda, page: 1, pageSize: 20 } })).data.data ?? [], enabled: busqueda.length >= 2 && asociado })
  const parametrosQuery = useQuery({ queryKey: ['rc', 'parametros'], queryFn: reciboCajaApi.getParametros, retry: false })
  const bancos = useQuery({ queryKey: ['rc', 'cuentas-bancarias'], queryFn: async () => (await maestroCuentasBancariasApi.listarConfig(true, true)).data })
  const parametros: ParametrosRC = useMemo(() => {
    const p = parametrosQuery.data
    return { limite: (p?.limite_ajuste_peso ?? 0) > 0 ? p!.limite_ajuste_peso : FALLBACK_RC.limite, ajusteDescuento: p?.cuentas?.cuenta_ajuste_peso_descuento?.rowid ?? FALLBACK_RC.ajusteDescuento, ajusteIngreso: p?.cuentas?.cuenta_ajuste_peso_ingreso?.rowid ?? FALLBACK_RC.ajusteIngreso, descuentoFinanciero: p?.cuentas?.cuenta_descuento_financiero?.rowid ?? FALLBACK_RC.descuentoFinanciero, anticipo: p?.cuentas?.cuenta_anticipo?.rowid ?? FALLBACK_RC.anticipo }
  }, [parametrosQuery.data])
  const descuentosEfectivos = useMemo(() => ({ ...descuentos, ...descuentosManuales }), [descuentos, descuentosManuales])
  const aplicar = facturas.some(f => elegibleDescuento(f, descuentosEfectivos[f.rowid] ?? 0) && (descuentosEfectivos[f.rowid] ?? 0) > 0)
  const neto = useMemo(() => totalesRC(facturas, descuentosEfectivos, aplicar, [], parametros.limite).neto, [facturas, descuentosEfectivos, aplicar, parametros.limite])
  const totales = useMemo(() => totalesRC(facturas, descuentosEfectivos, aplicar, pagos, parametros.limite), [facturas, descuentosEfectivos, aplicar, pagos, parametros.limite])
  const totalTransferencia = pagos.filter(p => p.codigo === 'CG1' && p.valor > 0).reduce((sum, p) => sum + p.valor, 0)
  const requiereConfirmacion = Boolean(parametrosQuery.data?.exigir_aprobacion_transferencia && cliente && totalTransferencia > 0)
  const disponibles = useQuery({ queryKey: ['transferencias-confirmacion', 'disponibles', cliente?.f9740_id], queryFn: () => transferenciasConfirmacionApi.disponibles(cliente!.f9740_id), enabled: requiereConfirmacion, retry: false })
  const disponiblesOrdenadas = useMemo(() => [...(disponibles.data ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id), [disponibles.data])
  const seleccionAuto = useMemo(() => {
    let suma = 0
    return disponiblesOrdenadas.filter(row => { if (suma >= totalTransferencia - 1) return false; suma += Number(row.valor) || 0; return true }).map(row => row.id)
  }, [disponiblesOrdenadas, totalTransferencia])
  const seleccionKey = `${cliente?.f9740_id ?? ''}:${totalTransferencia}:${disponiblesOrdenadas.map(row => `${row.id}:${row.valor}`).join(',')}`
  const [seleccionManual, setSeleccionManual] = useState<{ key: string; ids: number[] } | null>(null)
  const confirmacionesIds = seleccionManual?.key === seleccionKey ? seleccionManual.ids : seleccionAuto
  const totalConfirmado = disponiblesOrdenadas.filter(row => confirmacionesIds.includes(row.id)).reduce((sum, row) => sum + (Number(row.valor) || 0), 0)
  // Saldo a favor (INC-7): se elige entre lo que la cajera ya aprobó para este cliente; el API cruza sus anticipos
  const totalSaldo = pagos.filter(p => p.codigo === 'SD' && p.valor > 0).reduce((sum, p) => sum + p.valor, 0)
  const requiereSaldo = Boolean(cliente && pagos.some(p => p.codigo === 'SD'))
  const saldoDisponible = useQuery({ queryKey: ['transferencias-confirmacion', 'disponibles-saldo', cliente?.f9740_id], queryFn: () => transferenciasConfirmacionApi.disponibles(cliente!.f9740_id, 'SALDO'), enabled: requiereSaldo, retry: false })
  const saldoOrdenado = useMemo(() => [...(saldoDisponible.data ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id), [saldoDisponible.data])
  const saldoAuto = useMemo(() => {
    let suma = 0
    return saldoOrdenado.filter(row => { if (suma >= totalSaldo - 1) return false; suma += Number(row.valor) || 0; return true }).map(row => row.id)
  }, [saldoOrdenado, totalSaldo])
  const saldoKey = `${cliente?.f9740_id ?? ''}:${totalSaldo}:${saldoOrdenado.map(row => `${row.id}:${row.valor}`).join(',')}`
  const [saldoManual, setSaldoManual] = useState<{ key: string; ids: number[] } | null>(null)
  const saldoIds = saldoManual?.key === saldoKey ? saldoManual.ids : saldoAuto
  const totalSaldoElegido = saldoOrdenado.filter(row => saldoIds.includes(row.id)).reduce((sum, row) => sum + (Number(row.valor) || 0), 0)
  const saldoCuadra = Math.abs(totalSaldoElegido - totalSaldo) <= 1
  const seleccionadas = useMemo(() => facturas.filter(f => f.seleccionada && f.valor > 0), [facturas])
  const cambio = () => { intento.current = null; setError(''); setExito('') }
  const reset = () => {
    cambio(); facturasVersion.current++; descuentoVersion.current++
    setBusqueda(''); setCliente(null); setFacturas([]); setPagina(1); setMasFacturas(false); setSoportesEnvio([])
    setDescuentos({}); setDescuentosManuales({}); setPagos([]); setEditados(new Set())
    setObservacion(''); setNotasManual(null); setCo(coInicial(centroOperacionActivo)); setEncabezadoManual(false)
    setSeleccionManual(null); setSaldoManual(null)
  }
  const cargarFacturas = async (id: number, page: number, acumular = false) => {
    const version = ++facturasVersion.current
    setCargandoFacturas(true); setError('')
    try {
      const res = await apiClient.get<{ data: FacturaRaw[]; pagination?: { totalPages?: number }; hasMore?: boolean }>('/factura/facturas', { params: { id_tercero: id, page, pageSize: 100 } })
      if (version !== facturasVersion.current) return
      const rows = (res.data.data ?? []).map(mapFactura).filter(f => f.rowid > 0 && f.saldo > 0)
      setFacturas(prev => acumular ? [...prev, ...rows] : rows)
      setPagina(page)
      setMasFacturas(res.data.pagination?.totalPages != null ? page < res.data.pagination.totalPages : res.data.hasMore ?? rows.length >= 100)
    } catch (e) { if (version === facturasVersion.current) setError(errorMensaje(e)) }
    finally { if (version === facturasVersion.current) setCargandoFacturas(false) }
  }
  // Venimos de una transferencia aprobada: se busca el cliente por su NIT y, si aparece, queda elegido.
  const nitPrecargado = useRef(nitInicial ?? '')
  useEffect(() => { if (nitPrecargado.current) setBusqueda(nitPrecargado.current) }, [])
  useEffect(() => {
    const nit = nitPrecargado.current
    if (!nit || cliente || !clientes.data?.length) return
    const solo = (v: unknown) => String(v ?? '').replace(/\D/g, '')
    const exacto = clientes.data.find(c => solo(c.f9740_nit) === solo(nit)) ?? (clientes.data.length === 1 ? clientes.data[0] : undefined)
    if (!exacto) return
    nitPrecargado.current = ''
    elegirClienteRef.current(exacto)
  }, [clientes.data, cliente])
  const limpiarCliente = () => {
    cambio(); facturasVersion.current++; descuentoVersion.current++
    setCliente(null); setFacturas([]); setDescuentos({}); setDescuentosManuales({})
    setPagos([]); setEditados(new Set()); setObservacion(''); setNotasManual(null)
    setMasFacturas(false); setCargandoFacturas(false); setCargandoDescuentos(false)
    setCo(coInicial(centroOperacionActivo)); setEncabezadoManual(false)
    setSeleccionManual(null); setSaldoManual(null)
  }
  const elegirClienteRef = useRef<(c: Client) => void>(() => {})
  const elegirCliente = (c: Client) => {
    limpiarCliente(); setCliente(c); setObservacion(`Recaudo ${c.f9740_razon_social || c.f9740_nombre}`)
    void cargarFacturas(c.f9740_id, 1)
  }
  elegirClienteRef.current = elegirCliente
  const actualizarFactura = (rowid: number, valor: number, seleccionada: boolean) => {
    cambio()
    setFacturas(prev => prev.map(f => f.rowid === rowid ? { ...f, valor: seleccionada ? valor : 0, seleccionada } : f))
  }
  useEffect(() => {
    const version = ++descuentoVersion.current
    const elegibles = facturas.filter(f => elegibleDescuento(f))
    if (!elegibles.length) { setDescuentos({}); setCargandoDescuentos(false); return }
    setCargandoDescuentos(true)
    Promise.all(elegibles.map(async f => {
      const r = await apiClient.post<{ data?: { valor_descuento?: number | string }; valor_descuento?: number | string }>('/financiero/hallar-dsctos-sas', { p_id_cia: f.idCia, p_fecha: hoy(), p_rowid_sa: f.rowid, p_id_medio_pago: 'CG1', p_ind_tipo_tercero: 1 }, { silenciarAviso: true })
      return [f.rowid, Math.max(0, parseMonto(r.data.data?.valor_descuento ?? r.data.valor_descuento))] as const
    })).then(entries => {
      if (version !== descuentoVersion.current) return
      setDescuentos(Object.fromEntries(entries))
    }).catch(e => {
      if (version === descuentoVersion.current) { setDescuentos({}); setError(`No se pudo consultar el descuento financiero: ${errorMensaje(e)}`) }
    }).finally(() => { if (version === descuentoVersion.current) setCargandoDescuentos(false) })
  }, [facturas])
  useEffect(() => {
    if (encabezadoManual || !seleccionadas.length) return
    const idCo = seleccionadas[0].idCo
    if (idCo === '001' || idCo === '002') setCo(idCo)
  }, [seleccionadas, encabezadoManual])
  const codigosPago = pagos.map(p => p.codigo).join(',')
  useEffect(() => {
    setPagos(prev => {
      const ultimo = [...prev].reverse().find(p => !editados.has(p.id))
      if (!ultimo) return prev
      const otros = prev.reduce((s, p) => s + (p.id === ultimo.id || !editados.has(p.id) ? 0 : p.valor), 0)
      const restante = redondear(Math.max(0, neto - otros))
      if (prev.every(p => editados.has(p.id) || p.valor === (p.id === ultimo.id ? restante : 0))) return prev
      return prev.map(p => editados.has(p.id) ? p : { ...p, valor: p.id === ultimo.id ? restante : 0 })
    })
  }, [neto, editados])
  useEffect(() => {
    if (bancos.data?.length !== 1) return
    const cuenta = bancos.data[0].f026_id
    setPagos(prev => prev.map(p => p.codigo === 'CG1' && !p.cuenta ? { ...p, cuenta } : p))
  }, [bancos.data, codigosPago])
  const cambiarPago = (id: string, patch: Partial<PagoRC>, valorManual = false) => {
    cambio()
    if (valorManual) setEditados(prev => new Set(prev).add(id))
    if (patch.codigo === 'CG1' && bancos.data?.length === 1) patch = { ...patch, cuenta: bancos.data[0].f026_id }
    setPagos(prev => prev.map(p => p.id === id ? { ...p, ...patch } : p))
  }
  const agregarPago = (codigo: PagoRC['codigo']) => {
    cambio()
    const nuevo = pagoVacio(codigo)
    if (codigo === 'CG1' && bancos.data?.length === 1) nuevo.cuenta = bancos.data[0].f026_id
    setEditados(prev => new Set([...prev, ...pagos.map(p => p.id)]))
    setPagos(prev => [...prev, nuevo])
  }
  const quitarPago = (id: string) => { cambio(); setPagos(prev => prev.filter(p => p.id !== id)); setEditados(prev => { const next = new Set(prev); next.delete(id); return next }) }
  const facturasValidas = seleccionadas.length > 0 && seleccionadas.every(f => Number.isFinite(f.valor) && f.valor > 0 && f.valor <= f.saldo)
  const coFacturas = [...new Set(seleccionadas.map(f => f.idCo))]
  const descuentosValidos = seleccionadas.every(f => { const n = descuentosEfectivos[f.rowid] ?? 0; return Number.isFinite(n) && n >= 0 && n < f.saldo })
  const pagosValidos = pagos.length > 0 && pagos.every(p => Number.isFinite(p.valor) && p.valor > 0 && (p.codigo !== 'CG1' || !!p.cuenta && !!p.fechaConsignacion) && (p.codigo !== 'TC' && p.codigo !== 'TD' || /^\d{4}$/.test(p.nroTarjeta.trim()) && p.autorizacion.trim().length >= 6))
  // Parte automática de las notas (facturas, pagos, ajuste y sello). Se calcula con un texto de relleno
  // para mostrarla desde el principio, antes de que la persona escriba nada.
  const SEP = ' | '
  const notasAutomaticas = useMemo(() => {
    const RELLENO = 'x'
    try {
      const completo = cliente && facturasValidas && pagosValidos && totales.clasificacion.tipo !== 'faltanteExcesivo'
        ? armarPayloadRC({ clienteId: cliente.f9740_id, facturas, descuentos: descuentosEfectivos, aplicar, pagos, parametros, observacion: RELLENO, usuario: sesion?.usuario ?? '?', co, caja, consecutivo: 1, ahora: new Date() }).p_notas
        : buildRcNotas({ observacion: RELLENO, facturas: [], mediosPago: [], ajusteTipo: 'none', ajusteMonto: 0, usuario: sesion?.usuario ?? '?', fechaHora: new Date() })
      return completo.slice(RELLENO.length + SEP.length)
    } catch (e) { return errorMensaje(e) }
  }, [cliente, facturas, descuentosEfectivos, aplicar, pagos, parametros, sesion?.usuario, co, caja, facturasValidas, pagosValidos, totales.clasificacion.tipo])
  // Lo que se ve y se guarda: el texto de la persona primero y, a continuación, lo automático
  const notasSugeridas = observacion ? `${observacion}${SEP}${notasAutomaticas}` : notasAutomaticas
  const notasFinal = notasManual ?? notasSugeridas
  const areaNotas = useRef<HTMLTextAreaElement>(null)
  const cursorNotas = useRef<number | null>(null)
  // Al escribir en el texto de la persona el campo se vuelve a armar; se devuelve el cursor a donde estaba
  useLayoutEffect(() => {
    if (cursorNotas.current !== null && areaNotas.current) areaNotas.current.setSelectionRange(cursorNotas.current, cursorNotas.current)
    cursorNotas.current = null
  })
  const editarNotas = (valor: string, cursor: number) => {
    cambio()
    if (notasManual !== null) { setNotasManual(valor); return }
    // Se escribió antes de la parte automática: sigue siendo "texto de la persona" y todo se actualiza en vivo
    const sufijo = `${SEP}${notasAutomaticas}`
    if (valor.endsWith(sufijo)) { cursorNotas.current = cursor; setObservacion(valor.slice(0, valor.length - sufijo.length)); return }
    if (valor === notasAutomaticas) { cursorNotas.current = cursor; setObservacion(''); return }
    // Sin texto de la persona todavía (solo se ve lo automático): lo que se escribe delante pasa a ser su texto
    if (!observacion && valor.endsWith(notasAutomaticas)) { cursorNotas.current = cursor; setObservacion(valor.slice(0, valor.length - notasAutomaticas.length)); return }
    // Tocó la parte automática: queda como texto libre hasta que vuelva a la sugerencia
    setNotasManual(valor)
  }
  const faltantes = [!cliente && 'Cliente', !facturasValidas && 'Al menos 1 factura', coFacturas.length > 1 && 'Facturas de distintos C.O. (haz un recibo por C.O.)', !descuentosValidos && 'El descuento debe ser mayor o igual a 0 y menor que el valor de la factura', !pagosValidos && 'Pagos válidos', !(notasManual !== null ? notasManual : observacion).trim() && 'Observación', notasFinal.length > 255 && 'Las notas superan 255 caracteres', cargandoDescuentos && 'Esperando descuento financiero', totales.clasificacion.tipo === 'faltanteExcesivo' && `Faltante supera el límite de ${formatters.currency(parametros.limite)}`, requiereConfirmacion && (disponibles.isLoading || disponibles.isFetching || disponibles.isError || totalConfirmado < totalTransferencia - 1) && 'Transferencia sin confirmación aprobada', requiereSaldo && (saldoDisponible.isLoading || saldoDisponible.isFetching || saldoDisponible.isError || !saldoCuadra) && 'Saldo a favor sin aprobación de la cajera por ese valor'].filter((v): v is string => !!v)
  const confirmarCreacion = (numeroRc: string | number) => {
    const suma = (codigo: PagoRC['codigo']) => redondear(pagos.filter(p => p.codigo === codigo && p.valor > 0).reduce((total, p) => total + p.valor, 0))
    const dejado = { efectivo: suma('EFE'), debito: suma('TD'), credito: suma('TC') }
    reset(); setExito(`RC ${numeroRc} creado`)
    setFondos(dejado.efectivo + dejado.debito + dejado.credito > 0 ? { numero: String(numeroRc), co, caja, ...dejado } : null)
    setTrasladosHechos({})
    void queryClient.invalidateQueries({ queryKey: ['recibo-caja'] })
    void queryClient.invalidateQueries({ queryKey: ['rc'] })
    void queryClient.invalidateQueries({ queryKey: ['transferencias-confirmacion'] })
    onCreated()
  }
  const verificarCreacion = async (key: string) => {
    setVerificando(true)
    const limite = Date.now() + 120000
    try {
      while (Date.now() < limite) {
        try {
          const res = await apiClient.get<{ status: 'PROCESSING' | 'COMPLETED' | 'FAILED'; rowid?: number; numero?: string | number; message?: string; data?: { status: 'PROCESSING' | 'COMPLETED' | 'FAILED'; rowid?: number; numero?: string | number; message?: string } }>(`/recibo-caja/procesar/estado/${encodeURIComponent(key)}`, { timeout: Math.min(10000, Math.max(1000, limite - Date.now())) })
          const estado = res.data.data ?? res.data
          if (estado.status === 'COMPLETED') { confirmarCreacion(estado.numero ?? intento.current?.payload.p_numero_docto ?? ''); return }
          if (estado.status === 'FAILED') { intento.current = null; setError(estado.message || 'No se pudo crear el recibo'); return }
        } catch (e) {
          if (axios.isAxiosError(e) && e.response?.status === 404) { setError('El recibo no se creó porque no llegó al servidor. Puedes volver a intentarlo; no se duplicará.'); return }
          if (!estadoIncierto(e)) { setError(errorMensaje(e)); return }
        }
        const restante = limite - Date.now()
        if (restante > 0) await pausa(Math.min(3000, restante))
      }
      setError('No se pudo confirmar si el recibo se creó. Revisa la pestaña Recibos antes de reintentar.')
    } finally { setVerificando(false) }
  }
  /** Manda el recibo a aprobación con el soporte (igual que el conductor desde la app): al aprobarse, el recibo se crea solo. */
  const enviarAprobacion = async () => {
    const pendientes = faltantes.filter(f => f !== 'Transferencia sin confirmación aprobada')
    if (pendientes.length) { setError(`Completa: ${pendientes.join(', ')}`); return }
    if (!soportesEnvio.length) { setError('Adjunta al menos un soporte de la transferencia.'); return }
    if (!cliente || !asociado || enviando || guardando) return
    setEnviando(true); setError('')
    try {
      const res = await apiClient.get<{ proximoConsecutivo?: { f022_cons_proximo?: number }; data?: { f022_cons_proximo?: number }; f022_cons_proximo?: number }>('/recibo-caja/proximo-consecutivo', { params: { id_cia: 1, id_tipo_docto: 'RC', id_co: co, p_bloquear: 0, p_leer_mandato_tipo: 0 } })
      const consecutivo = numero(res.data.proximoConsecutivo?.f022_cons_proximo ?? res.data.data?.f022_cons_proximo ?? res.data.f022_cons_proximo)
      if (!consecutivo) throw new Error('No se recibió un consecutivo válido')
      const payload = armarPayloadRC({ clienteId: cliente.f9740_id, facturas, descuentos: descuentosEfectivos, aplicar, pagos, parametros, observacion: notasManual?.trim() || observacion, usuario: sesion?.usuario ?? '?', co, caja, consecutivo, ahora: new Date() })
      if (notasManual !== null) payload.p_notas = notasManual.trim()
      const enviada = await transferenciasConfirmacionApi.crearRcPendiente(payload as unknown as Record<string, unknown>, soportesEnvio)
      reset(); setExito(`Transferencia enviada a aprobación (solicitud #${enviada.id}). Cuando la aprueben se crea el recibo con estos datos.`)
      void queryClient.invalidateQueries({ queryKey: ['transferencias-confirmacion'] })
    } catch (e) { setError(errorMensaje(e)) } finally { setEnviando(false) }
  }
  // Transferencia sin aprobar: el botón principal pasa a «Enviar transferencia a aprobación» (pide el soporte) en vez de dejar al usuario trabado.
  const modoEnvio = requiereConfirmacion && !disponibles.isFetching && !disponibles.isError && totalConfirmado < totalTransferencia - 1
  const faltantesResumen = modoEnvio
    ? [...faltantes.filter(f => f !== 'Transferencia sin confirmación aprobada'), ...(soportesEnvio.length ? [] : ['Adjunta el soporte de la transferencia (en la sección Pago)'])]
    : faltantes
  const guardar = async () => {
    if (faltantes.length) { setError(`Completa: ${faltantes.join(', ')}`); return }
    if (!cliente || !asociado || guardando || verificando) return
    setGuardando(true); setError('')
    try {
      if (!intento.current) {
        const res = await apiClient.get<{ proximoConsecutivo?: { f022_cons_proximo?: number }; data?: { f022_cons_proximo?: number }; f022_cons_proximo?: number }>('/recibo-caja/proximo-consecutivo', { params: { id_cia: 1, id_tipo_docto: 'RC', id_co: co, p_bloquear: 0, p_leer_mandato_tipo: 0 } })
        const consecutivo = numero(res.data.proximoConsecutivo?.f022_cons_proximo ?? res.data.data?.f022_cons_proximo ?? res.data.f022_cons_proximo)
        if (!consecutivo) throw new Error('No se recibió un consecutivo válido')
        const payload = armarPayloadRC({ clienteId: cliente.f9740_id, facturas, descuentos: descuentosEfectivos, aplicar, pagos, parametros, observacion: notasManual?.trim() || observacion, usuario: sesion?.usuario ?? '?', co, caja, consecutivo, ahora: new Date() })
        if (notasManual !== null) payload.p_notas = notasManual.trim()
        if (requiereConfirmacion) payload.p_confirmaciones_transferencia = confirmacionesIds
        if (requiereSaldo) payload.p_confirmaciones_saldo = saldoIds
        intento.current = { key: crypto.randomUUID(), payload }
      }
      const actual = intento.current
      const res = await apiClient.post<{ success?: boolean; status?: string; data?: Record<string, unknown>; message?: string }>('/recibo-caja/procesar', actual.payload, { headers: { 'Idempotency-Key': actual.key }, timeout: 120000, silenciarAviso: true })
      if (res.status === 202 || res.data.status === 'PROCESSING') { await verificarCreacion(actual.key); return }
      if (res.data.success === false) throw new Error(res.data.message || 'No se pudo crear el recibo')
      const numeroRc = String(res.data.data?.numero_docto ?? res.data.data?.p_numero_docto ?? actual.payload.p_numero_docto)
      confirmarCreacion(numeroRc)
    } catch (e) { if (estadoIncierto(e) && intento.current) await verificarCreacion(intento.current.key); else setError(errorMensaje(e)) } finally { setGuardando(false) }
  }
  if (me.isLoading) return <Cargando texto="Consultando usuario SIESA" />
  if (me.isError) return <div className="p-6 text-sm text-red-600 dark:text-red-400">No se pudo verificar la asociación SIESA: {errorMensaje(me.error)} <Button variant="outline" onClick={() => void me.refetch()}>Reintentar</Button></div>
  if (!asociado) return <p className="m-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm font-medium text-amber-700 dark:text-amber-400">Tu usuario no está asociado a un usuario de SIESA; pide al administrador que lo asocie en Maestro de usuarios.</p>
  return <div className="p-3 pb-28 lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:pb-3">
    {exito && <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
      <span>{exito}</span>
      <span className="flex flex-wrap items-center gap-2">
        {fondos && puede(P.CREAR_TRASLADO_FONDOS) && <Button variant="outline" onClick={() => setTrasladando(true)}>Trasladar fondos</Button>}
        <Button variant="outline" onClick={() => { setFondos(null); reset() }}>Nuevo recibo</Button>
      </span>
    </div>}
    {trasladando && fondos && <TrasladoDespuesDelRC rc={fondos} hechos={trasladosHechos} alHacer={(codigo, hecho) => setTrasladosHechos(actual => ({ ...actual, [codigo]: hecho }))} alCerrar={() => setTrasladando(false)} />}
    {verificando && <div role="status" className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2 text-sm text-amber-700 dark:text-amber-400">Verificando si el recibo se creó…</div>}
    {error && <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-700 dark:text-red-400 lg:hidden">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
      <p className="min-w-0 flex-1 text-sm">{error}</p>
      <button type="button" aria-label="Cerrar" onClick={() => setError('')} className="rounded p-1 opacity-70 hover:opacity-100"><X className="h-4 w-4" /></button>
    </div>}
    <div className="grid items-start gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-stretch">
      <fieldset disabled={guardando || verificando} className="min-w-0 space-y-3 lg:flex lg:min-h-0 lg:flex-col lg:space-y-0 lg:gap-3 lg:overflow-y-auto">
        <Card className={`${section} rounded-xl lg:shrink-0`}>
          <div className="grid gap-3 lg:grid-cols-[auto_125px_130px_minmax(0,1fr)] lg:items-center">
            <div className="flex min-w-0 items-center gap-2 whitespace-nowrap text-xs">A nombre de <Badge variant="secondary" className="max-w-24 truncate" title={usuarioSiesa?.siesa_nombre ?? undefined}>{usuarioSiesa?.siesa_nombre}</Badge></div>
            <label className="flex min-w-0 items-center gap-2 text-xs font-medium text-muted-foreground">C.O.
              <span className="min-w-0 flex-1"><Select className="h-9 text-sm" value={co} onChange={e => { cambio(); setCo(e.target.value); setEncabezadoManual(true) }}>
                <option value="001">001 · Principal</option><option value="002">002 · Almateriales</option>
              </Select></span>
            </label>
            <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-muted-foreground">Caja
              <span className="flex h-9 min-w-0 flex-1 items-center rounded-md border border-input bg-muted/40 px-3 text-sm text-foreground" title="La caja depende del C.O.">{caja === '80' ? '80 · Ferretería' : '40 · Vía 40'}</span>
            </div>
            <div className="min-w-0"><ClienteAutocomplete cliente={cliente} resultados={clientes.data ?? []} termino={busqueda} buscando={clientes.isFetching}
              error={clientes.isError ? errorMensaje(clientes.error) : undefined}
              onSearch={setBusqueda} onSelect={elegirCliente} onChange={limpiarCliente} /></div>
          </div>
          {encabezadoManual && coFacturas.length === 1 && coFacturas[0] && coFacturas[0] !== co && <p role="status" className="mt-1 text-xs text-amber-700 dark:text-amber-400">Las facturas son del C.O. {coFacturas[0]} y el recibo quedará en {co}</p>}
        </Card>
        <Card className={`${section} rounded-xl ${!cliente ? 'opacity-60' : ''} lg:flex lg:min-h-[26rem] lg:flex-1 lg:flex-col`}>
          {!cliente ? <><h2 className={`${title} mb-2`}>Facturas</h2><p className="text-sm text-muted-foreground">Elige un cliente para cargar sus facturas.</p></> :
            <FacturasTabla facturas={facturas} descuentos={descuentosEfectivos} descuentosSugeridos={descuentos} descuentosManuales={descuentosManuales} aplicar={aplicar} cargando={cargandoFacturas} mas={masFacturas}
              onChange={actualizarFactura}
              onDescuento={(rowid, valor) => { cambio(); setDescuentosManuales(prev => ({ ...prev, [rowid]: valor })) }}
              onRestaurar={rowid => { cambio(); setDescuentosManuales(prev => { const next = { ...prev }; delete next[rowid]; return next }) }}
              onAll={() => { cambio(); setFacturas(prev => prev.map(f => ({ ...f, seleccionada: true, valor: f.saldo }))) }}
              onClear={() => { cambio(); setFacturas(prev => prev.map(f => ({ ...f, seleccionada: false, valor: 0 }))) }}
              onMore={() => void cargarFacturas(cliente.f9740_id, pagina + 1, true)} />}
          <p className="mt-1 text-[11px] text-muted-foreground">{cargandoDescuentos ? 'Consultando descuento SAS… · ' : ''}El descuento aplica a facturas pagadas completas y a tiempo. Ajuste al peso hasta {formatters.currency(parametros.limite)}.</p>
        </Card>
        <div className="grid gap-3 lg:max-h-[42vh] lg:shrink-0 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:overflow-y-auto">
        <Card className={`${section} rounded-xl ${!cliente ? 'opacity-60' : ''}`}>
          <h2 className={`${title} mb-2`}>Pago</h2>
          {!cliente ? <p className="text-sm text-muted-foreground">Elige un cliente para registrar el pago.</p> :
            <MediosPago pagos={pagos} editados={editados} cuentas={bancos.data ?? []}
              onChange={cambiarPago} onAdd={agregarPago} onRemove={quitarPago} />}
          {requiereSaldo && <div className="mt-2 rounded-lg border border-border p-2">
            <h3 className="text-xs font-semibold">Saldo a favor aprobado del cliente</h3>
            {saldoDisponible.isFetching && <Cargando compacto texto="Consultando saldo aprobado" />}
            {saldoDisponible.isError && <p className="mt-2 text-xs text-destructive">No se pudo consultar el saldo aprobado.</p>}
            {!saldoDisponible.isFetching && !saldoDisponible.isError && saldoOrdenado.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No hay saldo a favor aprobado para este cliente. La cajera debe aprobarlo primero en <Link className="text-primary underline" to="/tesoreria/confirmacion-transferencias">confirmación de transferencias</Link>.</p>}
            <div className="mt-2 max-h-28 space-y-1 overflow-y-auto">{saldoOrdenado.map(row => <label key={row.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-border p-1.5 text-xs">
              <input type="checkbox" className="mt-1" checked={saldoIds.includes(row.id)} onChange={() => { cambio(); setSaldoManual({ key: saldoKey, ids: saldoIds.includes(row.id) ? saldoIds.filter(id => id !== row.id) : [...saldoIds, row.id] }) }} />
              <span className="min-w-0 flex-1">{formatters.dateOnly(row.created_at)} · Solicitud #{row.id}<span className="block text-xs text-muted-foreground">Aprobó {row.revisado_by_usuario || '—'}</span></span>
              <span className="text-right font-semibold tabular-nums">{formatters.currency(Number(row.valor) || 0)}</span>
            </label>)}</div>
            <p className={`mt-2 text-right text-xs tabular-nums ${saldoCuadra ? 'text-foreground' : 'text-destructive'}`}>Seleccionado {formatters.currency(totalSaldoElegido)} / Saldo a favor {formatters.currency(totalSaldo)}</p>
          </div>}
          {requiereConfirmacion && <div className="mt-2 rounded-lg border border-border p-2">
            <h3 className="text-xs font-semibold">Transferencias aprobadas del cliente</h3>
            {disponibles.isFetching && <Cargando compacto texto="Consultando confirmaciones" />}
            {disponibles.isError && <p className="mt-2 text-xs text-destructive">No se pudieron consultar las confirmaciones.</p>}
            {!disponibles.isFetching && !disponibles.isError && disponiblesOrdenadas.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No hay transferencias aprobadas. <Link className="text-primary underline" to="/tesoreria/confirmacion-transferencias">Ir a confirmación de transferencias</Link></p>}
            <div className="mt-2 max-h-28 space-y-1 overflow-y-auto">{disponiblesOrdenadas.map(row => <label key={row.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-border p-1.5 text-xs">
              <input type="checkbox" className="mt-1" checked={confirmacionesIds.includes(row.id)} onChange={() => { cambio(); setSeleccionManual({ key: seleccionKey, ids: confirmacionesIds.includes(row.id) ? confirmacionesIds.filter(id => id !== row.id) : [...confirmacionesIds, row.id] }) }} />
              <span className="min-w-0 flex-1">{formatters.dateOnly(row.fecha_transferencia)} · {row.id_cta_bancaria} · {row.referencia || 'Sin referencia'}<span className="block text-xs text-muted-foreground">Aprobó {row.revisado_by_usuario || '—'}</span></span>
              <span className="text-right font-semibold tabular-nums">{formatters.currency(Number(row.valor) || 0)}</span>
            </label>)}</div>
            <p className={`mt-2 text-right text-xs tabular-nums ${totalConfirmado < totalTransferencia - 1 ? 'text-destructive' : 'text-foreground'}`}>Seleccionado {formatters.currency(totalConfirmado)} / Transferencia {formatters.currency(totalTransferencia)}</p>
            {totalConfirmado < totalTransferencia - 1 && <div className="mt-2 space-y-2 rounded-lg border-2 border-dashed border-primary/50 bg-primary/5 p-2">
              <h4 className="text-xs font-semibold">Paso para esta transferencia: adjunta el soporte y envíala a aprobación</h4>
              <p className="text-xs text-muted-foreground">Adjunta el soporte aquí y pulsa el botón rojo «Enviar transferencia a aprobación». Cuando la aprueben, el recibo se crea solo con estos datos.</p>
              <ZonaSoportes archivos={soportesEnvio} disabled={enviando} ayuda="1 a 10 soportes; JPG, PNG, WEBP o PDF; máximo 10 MB cada uno."
                onAgregar={nuevos => { const mensaje = validarSoportes(nuevos, soportesEnvio.length); if (mensaje) { setError(mensaje); return } setError(''); setSoportesEnvio(prev => [...prev, ...nuevos]) }}
                onQuitar={i => setSoportesEnvio(prev => prev.filter((_, index) => index !== i))} />
            </div>}
          </div>}
        </Card>
        <Card className={`${section} rounded-xl ${!cliente ? 'opacity-60' : ''}`}>
          <h2 className={`${title} mb-2`}>Observación y notas</h2>
          {!cliente ? <p className="text-sm text-muted-foreground">Elige un cliente para completar la observación.</p> : <>
            <textarea ref={areaNotas} value={notasFinal} onChange={e => editarNotas(e.target.value, e.target.selectionStart)} rows={4} aria-label="Observación y notas"
              className="w-full rounded-md border border-input bg-background p-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="Escribe aquí el motivo del recaudo" />
            <div className="mt-1 flex items-center justify-between gap-2 text-xs">
              {notasManual !== null
                ? <button type="button" onClick={() => { cambio(); setNotasManual(null) }} className="font-medium text-primary hover:underline">Volver a la sugerencia</button>
                : <span className="text-muted-foreground">Lo que escribas va primero; el resto se agrega solo.</span>}
              <span className={`tabular-nums ${notasFinal.length > 255 ? 'font-semibold text-destructive' : 'text-muted-foreground'}`}>{notasFinal.length}/255</span>
            </div>
          </>}
        </Card>
        </div>
      </fieldset>
      <ResumenRecibo totales={totales} faltantes={faltantesResumen} guardando={guardando || enviando} verificando={verificando} error={error} onDismissError={() => setError('')}
        onSave={() => void (modoEnvio ? enviarAprobacion() : guardar())}
        etiqueta={modoEnvio ? 'Enviar transferencia a aprobación' : 'Crear recibo'}
        nota={modoEnvio ? 'Esta transferencia aún no está aprobada. Adjunta el soporte y envíala: cuando la aprueben, el recibo se crea solo con estos datos.' : undefined} />
    </div>
  </div>
}
