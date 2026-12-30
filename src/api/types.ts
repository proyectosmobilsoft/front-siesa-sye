export interface Client {
  f9740_id: number
  f9740_nit: string
  f9740_razon_social: string
  f9740_nombre: string
  f9740_email: string | null
  f9740_telefono: string | null
  f9740_celular: string | null
  f9740_direccion1: string | null
}

export interface Company {
  f010_id: number
  f010_razon_social: string
  f010_nit: string
  f010_ind_estado: number
  f010_ult_ano_cerrado: number
  f010_direccion?: string
  f010_telefono?: string
  f010_email?: string
  f010_fecha_creacion?: string
  f010_ultima_actualizacion?: string
}

export interface Product {
  f120_id: number
  f120_referencia: string
  f120_descripcion: string
  f120_ind_compra: number
  f120_ind_venta: number
  f120_ind_manufactura: number
  f120_ind_lote: number
  f120_ind_serial: number
  f120_ind_controlado: number
  f120_fecha_creacion: string
  f120_fecha_actualizacion: string
}

export interface ClientsResponse {
  success: boolean
  data: Client[]
}

export interface ClientsActivosResponse {
  success: boolean
  data: {
    activos_anio: number
    clientes?: Client[]
  }
}

export interface CompaniesResponse {
  success: boolean
  data: Company[]
}

export interface ProductsResponse {
  success: boolean
  data: Product[]
}

export interface DailyOrder {
  rowid: number
  'Fecha docto': string
  'Hora creacion': string
  'ID. CO': string
  Estado: string
  'Desc. CO': string
  'Hora creacion dt': string
}

export interface DailyOrdersResponse {
  success: boolean
  data: DailyOrder[]
}

export interface SalesSummary {
  'Fecha documento': string
  'Guid documento': string
  'Vendedor': string
  'Vlr. Neto documento': number
  'Numero de unidades docto': number
  'Item resumen': string
  'Desc. grupo clase docto.': string
  'Centro de OP': string
  'Compania': number
}

export interface SalesSummaryResponse {
  success: boolean
  data: SalesSummary[]
}

export interface Vendor {
  'Codigo vendedor': string
  'Nombre vendedor': string
  'Valor subtotal': number
  'Valor neto': number
}

export interface DailyOrdersStatusBreakdownItem {
  estado: string
  count: number
}

export interface DailyOrdersStatusBreakdownResponse {
  success: boolean
  data: DailyOrdersStatusBreakdownItem[]
}

export interface VendorsResponse {
  success: boolean
  data: Vendor[]
}

export interface Factura {
  [key: string]: any // Estructura flexible para facturas
}

export interface FacturasResponse {
  success: boolean
  data: Factura[]
  total?: number
  page?: number
  pageSize?: number
  totalPages?: number
}

export interface FacturasParams {
  periodoInicial?: number // YYYYMM format
  periodoFinal?: number // YYYYMM format
  page?: number
  pageSize?: number
}

export interface EstadoFinanciero {
  [key: string]: any // Estructura flexible para estados financieros
}

export interface EstadosFinancierosResponse {
  success: boolean
  data: EstadoFinanciero[]
}

export interface EstadosFinancierosParams {
  periodoInicial?: number // YYYYMM format
  periodoFinal?: number // YYYYMM format
}

export interface PerdidasGanancias {
  TipoCuenta: string
  Cuenta: string
  Total: number
}

export interface PerdidasGananciasResponse {
  success: boolean
  data: PerdidasGanancias[]
}

export interface PerdidasGananciasParams {
  periodoInicial?: number // YYYYMM format
  periodoFinal?: number // YYYYMM format
}

export interface TendenciaMensual {
  Periodo: number // YYYYMM format
  Ingresos: number
  Costos: number
  Gastos: number
  Utilidad: number
}

export interface TendenciaMensualResponse {
  success: boolean
  data: TendenciaMensual[]
}

export interface TendenciaMensualParams {
  periodoInicial?: number // YYYYMM format
  periodoFinal?: number // YYYYMM format
}

export interface Pedido {
  [key: string]: any // Flexible structure for pedidos
}

export interface PedidosResponse {
  success: boolean
  data: Pedido[]
}

export interface PedidosParams {
  fechaInicial: string // ISO 8601 format (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss)
  fechaFinal: string // ISO 8601 format (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss)
}

export interface AnticipoOperativo {
  id: number
  saldo_pendiente?: number | null
  valor_desembolsado?: number | null
  cantidad_desembolsos?: number | null
  pendiente_legalizar?: boolean | null
  usuario_id: number
  usuario_nombre: string
  centro_operacion_codigo?: string | null
  valor_distribuido: number
  numero_anticipo: string
  fecha_solicitud: string
  area_departamento: string
  motivo_general: string
  fecha_inicio_operacion: string
  fecha_fin_estimada: string
  prioridad: string
  forma_entrega: string
  fecha_requerida_dinero: string
  observaciones_financieras: string
  responsable_aprobacion: string
  valor_solicitado: number
  valor_aprobado?: number | null
  desembolso_rowid_docto?: number | null
  desembolso_docto?: string | null
  desembolso_caja?: string | null
  desembolso_fecha?: string | null
  desembolso_co?: string | null
  desembolso_usuario_nombre?: string | null
  desembolso_docto_estado_codigo?: number | null
  desembolso_docto_estado?: string | null
  desembolso_docto_usuario_anulacion?: string | null
  desembolso_docto_fecha_anulacion?: string | null
  estado: string
  created_at: string
  updated_at: string
}

export interface AnticiposOperativosResponse {
  success: boolean
  data: AnticipoOperativo[]
}

export interface CajaDesembolso {
  id_caja: '001' | '002'
  id_co: string
  nombre: string
  saldo_efectivo: number
}

export interface DesembolsoResult {
  docto: string
  pce_docto?: string
  rowid_docto: number
  valor: number
  caja?: string | CajaDesembolso
  valor_total?: number
  valor_desembolsado?: number
  saldo_pendiente?: number
  desembolso_completo?: boolean
}

export interface DesembolsoRegistro {
  id: number
  anticipo_id: number
  valor: number
  caja_co: string | null
  caja_nombre: string | null
  pce_docto: string | null
  usuario_id: number | null
  usuario_nombre: string | null
  created_at: string
  fecha_entrega?: string | null
}

export interface DesembolsosResumen {
  solicitud_id: number
  numero_anticipo: string
  estado: string | null
  valor_total: number
  valor_desembolsado: number
  saldo_pendiente: number
  cantidad_desembolsos: number
  desembolso_completo: boolean
  desembolsos: DesembolsoRegistro[]
}

export interface AnticipoOperativoCrearPayload {
  area_departamento: string
  motivo_general: string
  periodo_inicial?: string
  periodo_final?: string
  prioridad: string
  forma_entrega: 'Transferencia'
  fecha_requerida_dinero?: string
  observaciones: string | null
  responsable_aprobacion?: 'Tesorería'
  valor_solicitado: number
}

export interface AnticipoOperativoUpdatePayload {
  estado?: string
  observaciones_financieras?: string
  responsable_aprobacion?: string
  valor_distribuido?: number
}

export interface DistribucionItem {
  id: number
  anticipo_id: number
  usuario_id?: number
  conductor_id?: number
  nombre?: string
  usuario_nombre?: string
  conductor_nombre?: string
  centro_operacion_codigo?: string | null
  valor_asignado?: number
  valor?: number
  concepto?: string
  estado?: string
  fecha_asignacion?: string
  observaciones?: string
  [key: string]: unknown
}

export interface DistribucionResponse {
  success: boolean
  data: DistribucionItem[]
}

export interface Soporte {
  id: number
  anticipo_id: number
  usuario_id: number
  usuario_nombre: string
  valor: number
  concepto?: string
  ruta_foto: string
  created_at: string
  dispersacion_id?: number | null
  valor_distribuido: number
  total_justificado: number
  saldo_pendiente: number
}

export interface SoportesResponse {
  success: boolean
  data: Soporte[]
}

export type MovimientoEfectivoEstado = 'PENDIENTE' | 'CONFIRMADO' | 'ANULADO'
export type MovimientoEfectivoTipo = 'CREDITO' | 'DEBITO'

export interface MovimientoEfectivo {
  id: number
  conductor_id: number
  conductor_nombre?: string
  conductor_siesa_nombre?: string
  conductor_centro_operacion?: string | null
  tipo: MovimientoEfectivoTipo
  valor: number
  valor_confirmado: number | null
  diferencia: number | null
  diferencia_resuelta: boolean
  usuario_resuelve: number | null
  usuario_resuelve_nombre?: string
  fecha_resolucion: string | null
  fecha: string
  estado: MovimientoEfectivoEstado
  referencia: string | null
  usuario_registro: number | null
  usuario_confirma: number | null
  usuario_confirma_nombre?: string
  usuario_confirma_centro_operacion?: string | null
  fecha_confirma: string | null
  usuario_anula?: number | null
  usuario_anula_nombre?: string | null
  fecha_anulacion?: string | null
  motivo_anulacion?: string | null
  created_at: string
}

export interface MovimientosEfectivoResponse {
  success: boolean
  total: number
  data: MovimientoEfectivo[]
}

/**
 * Traslado de Fondos: mueve efectivo entre 2 cajas físicas de SIESA. Crea un
 * documento contable TC real, ya aprobado, y actualiza el saldo operativo de
 * ambas cajas en el mismo paso. Ver POST /api/caja-traspaso en el backend
 * (endpoint único: GET con ?vista=historial|cajas, POST con solo
 * id_caja_origen/destino/valor obligatorios).
 */
export interface CajaTraspaso {
  id_caja: string
  id_co: string
  rowid_auxiliar: number
  auxiliar: string | null
  nombre: string | null
  /** Saldo en efectivo actual de la caja (t372_co_cajas_saldos), snapshot en vivo de SIESA */
  saldo_efectivo: number
  /** Saldo en tarjeta débito (f372_saldo_tdb) */
  saldo_tarjeta_debito: number
  /** Saldo en tarjeta crédito (f372_saldo_tcr) */
  saldo_tarjeta_credito: number
}

export type MedioPagoTraspaso = 'EFE' | 'TC' | 'TD'

export interface CajasTraspasoResponse {
  success: boolean
  total: number
  data: CajaTraspaso[]
}

export interface TrasladoFondosCreado {
  rowid_docto: number
  consec_docto: number
  periodo: number
}

export interface TrasladoFondosCreadoResponse {
  success: boolean
  data: TrasladoFondosCreado
  message: string
}

export interface TrasladoFondosMov {
  id: number
  id_cia: number
  id_co_origen: string
  id_co_destino: string
  id_un: string
  id_moneda: string
  id_caja_origen: string
  id_caja_destino: string
  valor: number
  motivo: string | null
  usuario_id: number
  usuario_nombre?: string
  centro_operacion_codigo?: string | null
  fecha: string
  created_at: string
  rowid_auxiliar_origen: number | null
  rowid_auxiliar_destino: number | null
  /** Código contable del auxiliar (f253_id), ej. "11050501". */
  auxiliar_origen?: string | null
  auxiliar_destino?: string | null
  rowid_docto_siesa: number | null
  numero_tc: number | null
  periodo_tc: number | null
  tipo?: string | null
  medio_pago?: MedioPagoTraspaso | null
  estado_siesa: 'aprobado' | 'anulado' | 'elaboracion' | 'sin_documento' | null
  usuario_anulacion: string | null
  fecha_anulacion: string | null
}

export interface TrasladosFondosMovResponse {
  success: boolean
  total: number
  data: TrasladoFondosMov[]
}

export interface FacturaAfectadaRC {
  Rowid: number
  Tipo: string
  Numero: number
  Valor_Aplicado: number
  Descuento_Pp: number
}

export interface ReciboCajaUsuario {
  Rowid: number
  Fecha: string
  /** Timestamp de creación en SIESA (hora local guardada como si fuera UTC). */
  Fecha_Creacion?: string | null
  /** Notas del RC (f350_notas). En anulados es lo único que conserva las facturas. */
  Notas?: string | null
  'C.O.': string
  Tipo_Docto: string
  Numero: number
  Debitos: number
  Creditos: number
  Estado: number
  Id_tercero: number
  Tercero_Nit?: string
  Tercero_Nombre?: string
  Usuario_Creacion: string
  Usuario_Anulacion?: string | null
  Fecha_Anulacion?: string | null
  Caja_Id?: string
  Caja_Nombre?: string
  Facturas: FacturaAfectadaRC[]
  efectivo?: number
  consignacion?: number
  tarjeta_credito?: number
  tarjeta_debito?: number
  consignacion_cuenta?: string
  consignacion_cuenta_nombre?: string
  consignacion_cuenta_numero?: string
  [key: string]: unknown
}

export interface RecibosCajaUsuarioResponse {
  success: boolean
  total: number
  data: ReciboCajaUsuario[]
}

/** Evidencia en BD2 del RC de reemplazo de un recibo anulado en SIESA. */
export interface DocumentacionRCAnulado {
  id: number
  rc_rowid_siesa: number
  rc_numero_anulado: number
  usuario_conductor_siesa: string | null
  usuario_anulacion_siesa: string | null
  valor_efectivo_anulado: number
  numero_rc_reemplazo: number
  observacion: string | null
  version: number
  usuario_registro: number
  usuario_registro_nombre?: string
  fecha_registro: string
}

export interface DocumentacionRCAnuladoResponse {
  success: boolean
  total: number
  data: DocumentacionRCAnulado[]
}

export interface ResumenConductoresDiaItem {
  usuario_creacion: string
  conductor_nombre: string
  conductor_id?: number | null
  centro_operacion_codigo?: string | null
  total_efectivo: number
  total_consignacion: number
  total_tarjeta_credito?: number
  total_tarjeta_debito?: number
  /** Valor de las facturas cruzadas en los RC, antes de descuento PP. */
  total_facturas?: number
  total_descuento_pp?: number
  total: number
  recibos_count: number
  /** Facturas asignadas por la cajera que aún no se cobran (backlog total, no solo del rango). */
  asignacion_pendientes: number
  asignacion_valor_pendiente: number
  /** Facturas asignadas cobradas dentro de [fecha_inicial, fecha_final]. */
  asignacion_cobradas_rango: number
  asignacion_valor_cobrado_rango: number
}

export interface ResumenConductoresDia {
  fecha_inicial: string
  fecha_final: string
  conductores: ResumenConductoresDiaItem[]
}

export interface ResumenConductoresDiaResponse {
  success: boolean
  data: ResumenConductoresDia
}

/** Documento contable del flujo de egresos: PCE (desembolso) o PLC (legalización de una dispersión). */
export interface DocumentoEgreso {
  id: number
  tipo_docto: 'PCE' | 'PLC'
  docto: string
  co: string | null
  valor: number | null
  caja: string | null
  created_at: string
  notas: string | null
  solicitud_id: number | null
  numero_anticipo: string | null
  motivo_general: string | null
  dispersacion_id: number | null
  placa: string | null
  /** Solicitante (PCE) o conductor (PLC): a nombre de quién quedó el documento. */
  a_nombre_de: string | null
  a_nombre_de_rol: 'Solicitante' | 'Conductor'
  generado_por: string | null
}

/** Catálogos del formulario de dispersión (vehículos y tramos vienen de Vehiman; conductores son usuarios de SYE). */
export interface DispersionCatalogos {
  vehiculos: { id: number; placa: string; tipo_camion_id: number | null; redondear: boolean }[]
  tramos: { id: number; nombre: string; tipo_id: number | null }[]
  tipos: { id: number; nombre: string }[]
  componentes: { id: number; nombre: string }[]
  subcomponentes: { id: number; componente_id: number; nombre: string }[]
  proveedores: { id: number; nombre: string; documento: string }[]
  empleados: { id: number; nombre: string; tercero_nombre?: string | null; tiene_tercero_siesa: boolean }[]
  conductores: { id: number; nombre: string; maquinaria_cod: number | null; maquinaria_placa: string | null; siesa_nombre?: string | null; tercero_nombre?: string | null; tercero_nit?: string | null; tiene_tercero_siesa: boolean }[]
}

/** Gastos fijos que le tocarían a una dispersión (tramo + tipo de camión + toneladas). */
export interface EstimacionFijos {
  sin_tipo_camion: boolean
  tipo_camion: string | null
  conceptos: { concepto: string; modo: 'FIJO' | 'POR_TON'; valor: number }[]
  total: number
}

export interface PesoConductor {
  kg: number | null
  toneladas: number | null
  facturas: { factura: string; peso_kg: number }[]
}

/** Egreso desembolsado que se puede dispersar, con lo ya repartido y lo que queda. */
export interface EgresoDispersable {
  id: number
  numero_anticipo: string
  motivo_general: string | null
  desembolso_docto: string
  /** Día del anticipo (AAAA-MM-DD). */
  fecha_anticipo?: string | null
  estado: string
  solicitante: string | null
  usuario_id?: number | null
  valor_total: number
  dispersado: number
  sobrante_devuelto?: number
  sobrante_confirmado_siesa?: boolean
  disponible: number
}

export interface DispersionItemPayload {
  usuario_id: number
  /** Solo transporte: en mantenimiento va solo `usuario_id` y `valor`. */
  maquinaria_cod?: number
  placa?: string
  tramo_id?: number
  tipo_tramo_id?: number | null
  fecha_salida?: string
  fecha_llegada?: string | null
  toneladas?: number | null
  valor: number
  /** Solo mantenimiento: gastos del anticipo (componente, proveedor, vehículo). */
  gastos?: {
    componente_id: number
    subcomponente_id?: number | null
    tercero_id: number
    maquinaria_cod: number
    valor: number
    detalle?: string | null
    observacion?: string | null
  }[]
}

/** Una dispersión ya hecha de un egreso (control de quién recibió cuánto). */
export interface DispersionRealizada {
  id: number
  usuario_id: number
  conductor: string | null
  placa: string | null
  valor: number
  estado: string | null
  tramo_id: number | null
  fecha_salida: string | null
  fecha_llegada: string | null
  toneladas: number | null
  created_at: string
}

/** Dispersión de mantenimiento aún sin legalizar, con los gastos ya cargados (control interno de SYE, no va a SIESA). */
export interface MantenimientoPendiente {
  id: number
  anticipo_id: number
  numero_anticipo: string
  usuario_id: number
  empleado: string | null
  valor: number
  estado: string | null
  fecha_anticipo: string | null
  created_at: string
  total_gastos: number
  gastos: {
    id: number
    componente_id: number | null
    subcomponente_id: number | null
    tercero_id: number | null
    maquinaria_cod: number | null
    valor: number
    detalle: string | null
    observacion: string | null
  }[]
}

export type EstadoLegalizacion = 'POR APROBAR' | 'REVISADO' | 'APROBADO' | 'ENVIADO_CONTABILIDAD' | 'RECHAZADO'

export interface Legalizacion {
  id: number
  anticipo_id: number
  usuario_id: number
  valor: number
  estado: string
  placa: string | null
  maquinaria_cod: number | null
  created_at: string
  conductor: string
  numero_anticipo: string | null
  cuenta_contable: string | null
  n_gastos: number
  total_gastos: number
  plc_legalizacion: string | null
  plc_traslado: string | null
}

/** Una dispersión de una placa, sin importar el egreso (buscador por placa de Legalizaciones). */
export interface LegalizacionPlaca {
  id: number
  anticipo_id: number
  numero_anticipo: string | null
  conductor: string | null
  placa: string | null
  valor: number
  estado: string
  total_gastos: number
  /** valor − gastos vigentes */
  saldo: number
  n_gastos_rechazados: number
  /** El conductor aún no confirma que recibió el dinero. */
  por_confirmar: boolean
  /** Todavía hay algo por hacer (no está cerrada ni anulada). */
  pendiente: boolean
  created_at: string
}

/** Gasto por placa de los anticipos de una persona en un rango (para exportar a Excel). */
export interface GastosPorPlaca {
  desde: string
  hasta: string
  usuario_id: number
  porPlaca: { placa: string; anticipos: string; dispersiones: number; dispersado: number; gastos: number; saldo: number }[]
  porConcepto: { placa: string; concepto: string; gastos: number; valor: number }[]
  mantenimiento: { placa: string; gastos: number; valor: number }[]
}

export type EstadoRevisionGasto = 'RECHAZADO' | 'ANULADO' | null

export interface LegalizacionGasto {
  id: number
  concepto: string | null
  valor: number
  ruta_foto: string | null
  placa: string | null
  es_fijo?: boolean
  estado_revision?: EstadoRevisionGasto
  motivo_rechazo?: string | null
  created_at: string
}

export interface RechazarGastoResultado {
  id: number
  estado_revision: 'RECHAZADO'
  motivo_rechazo: string
}

/** Un paso del historial del egreso (para la línea de tiempo). */
export interface HistorialEgreso {
  id: number
  movimiento: string
  estado_anterior: string | null
  estado_nuevo: string | null
  observacion: string | null
  usuario_id: number | null
  usuario_nombre: string | null
  created_at: string
}

/** En qué se gastó un egreso: una fila por persona a la que se le dispersó, con sus gastos. */
export interface TrazabilidadDispersion {
  id: number
  usuario_id: number
  conductor: string
  placa: string | null
  valor: number
  estado: string
  created_at: string
  total_gastos: number
  saldo: number
  plc_traslado: string | null
  plc_legalizacion: string | null
  gastos: Omit<LegalizacionGasto, 'placa'>[]
}

export interface LegalizacionResultado {
  id: number
  estado: string
  envio?: { docto: string; total: number; gastos: number }
  envio_error?: string
}

export interface DevolucionesEgreso {
  filas: { numero_anticipo: string; documento: string; fecha: string; valor: number; notas: string; conductor: string | null; solicitante: string | null }[]
  resumen: { numero_anticipo: string; solicitante: string | null; devuelto: number; por_usar: number; disponible_egreso: number | null }[]
  total_devuelto: number
  total_por_usar: number
}

export interface CuadreEgreso {
  numero_anticipo: string
  motivo: string | null
  fecha: string
  en_semana: boolean
  entregado: number
  dispersado: number
  legalizado: number
  devuelto: number
  en_conductores: number
  en_mano: number
  saldo_siesa: number | null
  diferencia: number | null
  /** Dispersado en SYE que el conductor aún no confirma: SIESA lo traslada solo al confirmar. */
  pendiente_confirmar: number
  /** Dispersado a mantenimiento: SYE lo descuenta pero no viaja a SIESA, por eso se suma al comparar. */
  mantenimiento?: number
  /** Diferencia que sobra después de descontar lo pendiente de confirmar. */
  sin_explicar: number | null
}

export interface CuadrePersona {
  usuario_id: number | null
  nombre: string
  tercero: { rowid: number; nit: string | null } | null
  egresos: CuadreEgreso[]
  resumen: {
    entregado: number
    dispersado: number
    legalizado: number
    devuelto: number
    en_conductores: number
    en_mano_semana: number
    /** Las mismas cifras del PDF del cuadre semanal (solo la semana). */
    cierre?: { entregado: number; aprobado: number; por_aprobar: number; saldo_caja: number }
    arrastre: number
    efectivo_total: number
    saldo_siesa: number | null
    diferencia: number | null
    pendiente_confirmar: number
    mantenimiento?: number
    sin_explicar: number | null
  }
}

export interface CuadreCaja {
  desde: string
  hasta: string
  es_admin: boolean
  siesa_confirmado: boolean
  personas: CuadrePersona[]
}
