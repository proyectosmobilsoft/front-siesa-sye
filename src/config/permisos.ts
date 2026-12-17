/**
 * Códigos de permisos — coinciden exactamente con los del backend
 * (tablas auth_modulos / auth_permisos, expuestas en /auth-secundario/permisos).
 *
 * Cada módulo tiene un permiso de VISTA (VER_*) y, si el módulo permite
 * modificar datos, un permiso de ACCION por operación. Todo el catálogo está
 * asignado al rol ADMINISTRADOR salvo MODULO_CONDUCTOR, que es un marcador de
 * tipo de usuario y no una capacidad.
 *
 * Ojo: tener el código aquí NO restringe nada por sí solo. Restringe cuando se
 * usa en <ProtectedRoute permiso={...}>, en `permiso` del menú (navigation.ts)
 * o con usePermiso().puede(...) alrededor de un botón.
 */
export const PERMISOS = {
  // ─── Vistas / acceso a páginas ───
  DASHBOARD:              'VER_DASHBOARD',
  EGRESO:                 'VER_EGRESO',                         // Pantalla Egreso (web); la app móvil usa VER_ANTICIPO
  GESTION_VENTAS:         'VER_RECIBO',                         // Recibos de cartera
  VIATICOS:               'VER_VIATICO',
  LEGALIZACION_ANTICIPO:  'VER_LEGALIZACION_ANTICIPO',
  CONDUCTOR:              'MODULO_CONDUCTOR',
  TRASLADO_FONDOS:        'TRASLADO_FONDOS',
  CONCEPTOS:              'VER_CONCEPTOS',
  MAQUINARIA:             'VER_MAQUINARIA',
  MANTENIMIENTO:          'VER_MANTENIMIENTO',
  VER_EQUIPOS_MAQUINARIA: 'VER_EQUIPOS_MAQUINARIA',
  CREAR_EQUIPO_MAQUINARIA: 'CREAR_EQUIPO_MAQUINARIA',
  EDITAR_EQUIPO_MAQUINARIA: 'EDITAR_EQUIPO_MAQUINARIA',
  GESTIONAR_CATEGORIAS_MAQUINARIA: 'GESTIONAR_CATEGORIAS_MAQUINARIA',
  GESTIONAR_COMPONENTES_MAQUINARIA: 'GESTIONAR_COMPONENTES_MAQUINARIA',
  VER_LECTURAS_MAQUINARIA: 'VER_LECTURAS_MAQUINARIA',
  REGISTRAR_LECTURA_MAQUINARIA: 'REGISTRAR_LECTURA_MAQUINARIA',
  GESTIONAR_MOVIMIENTOS_MAQUINARIA: 'GESTIONAR_MOVIMIENTOS_MAQUINARIA',
  VER_HISTORIA_MAQUINARIA: 'VER_HISTORIA_MAQUINARIA',
  VER_HISTORIAL_TECNICO_MAQUINARIA: 'VER_HISTORIAL_TECNICO_MAQUINARIA',
  VER_HISTORIAL_REPUESTOS_MAQUINARIA: 'VER_HISTORIAL_REPUESTOS_MAQUINARIA',
  DUPLICAR_ACTIVIDADES_MAQUINARIA: 'DUPLICAR_ACTIVIDADES_MAQUINARIA',
  CREAR_ORDEN_PREVENTIVO: 'CREAR_ORDEN_PREVENTIVO',
  GESTIONAR_ORDEN_PREVENTIVO: 'GESTIONAR_ORDEN_PREVENTIVO',
  PROGRAMAR_PREVENTIVO:   'PROGRAMAR_PREVENTIVO',
  CREAR_ORDEN_CORRECTIVO: 'CREAR_ORDEN_CORRECTIVO',
  GESTIONAR_ORDEN_CORRECTIVO: 'GESTIONAR_ORDEN_CORRECTIVO',
  CAJAS:                  'VER_CAJAS',
  CUENTAS_BANCARIAS:      'VER_CUENTAS_BANCARIAS',
  MODULOS:                'VER_MODULOS',
  USUARIOS:               'VER_USUARIOS',
  ROLES:                  'VER_ROLES',
  DESCUENTOS:             'VER_DESCUENTOS',
  CLIENTES:               'VER_CLIENTES',
  PRODUCTOS:              'VER_PRODUCTOS',
  PEDIDOS:                'VER_PEDIDOS',
  FERREGANGA:             'VER_FERREGANGA',
  ANALISIS_FINANCIERO:    'VER_ANALISIS_FINANCIERO',
  REPORTE_PEDIDOS:        'VER_REPORTE_PEDIDOS',
  REPORTE_VENTAS:         'VER_REPORTE_VENTAS',
  REPORTE_VENDEDORES:     'VER_REPORTE_VENDEDORES',
  RECIBO_CAJA:            'VER_RECIBO_CAJA',
  RC_ANOMALOS:            'VER_RC_ANOMALOS',
  ENTREGA_RECAUDO:        'VER_ENTREGA_RECAUDO',
  CONFIRMACION_TRANSFERENCIA: 'VER_CONFIRMACION_TRANSFERENCIA',
  APROBADOR_TICKETS:      'APROBADOR_TICKETS',
  APROBAR_TRANSFERENCIA:  'APROBAR_TRANSFERENCIA',
  ASIGNACION_COBRO:       'ASIGNAR_COBRO',                      // Página de asignación de facturas a conductores
  PARAMETROS_RC:          'PARAMETRIZAR_RC',                    // Parámetros contables del Recibo de Caja
  TABLERO_COBROS:         'VER_TABLERO_COBROS',
  CONFIGURACION:          'VER_CONFIGURACION',
  AYUDA:                  'VER_AYUDA',
  INTERFAZ_CONTABLE:      'VER_INTERFAZ_CONTABLE',
  EGRESOS_FIJOS:          'VER_EGRESOS_FIJOS',
  PROPUESTA:              'VER_PROPUESTA',                      // Propuesta comercial (no la ven cajeras ni operativos)

  // ─── Acciones sobre anticipos ───
  CREAR_EGRESO:           'CREAR_EGRESO',
  EDITAR_EGRESO:          'EDITAR_EGRESO',
  AUTORIZAR_EGRESO:       'AUTORIZAR_EGRESO',
  DESEMBOLSAR_EGRESO:     'DESEMBOLSAR_EGRESO',
  RECHAZAR_EGRESO:        'RECHAZAR_EGRESO',                    // Rechazar un egreso ya autorizado que aún no se desembolsó
  VER_CUADRE_SEMANAL:     'VER_CUADRE_SEMANAL',                 // Ver el propio cuadre de caja de anticipos
  VER_CUADRE_TODOS:       'VER_CUADRE_TODOS',                   // Elegir de quién ver el cuadre (solo administración)
  DISPERSAR_EGRESO:       'DISPERSAR_EGRESO',                   // Repartir un egreso desembolsado entre conductores
  ELIMINAR_ANTICIPO:      'ELIMINAR_ANTICIPO',
  APROBAR_ANTICIPO:       'APROBAR_ANTICIPO',
  DISTRIBUIR_ANTICIPO:    'DISTRIBUIR_ANTICIPO',
  DESEMBOLSAR_ANTICIPO:   'DESEMBOLSAR_ANTICIPO',
  LEGALIZAR_ANTICIPO:     'LEGALIZAR_ANTICIPO',
  LEGALIZAR_EGRESO:       'LEGALIZAR_EGRESO',                   // El conductor legaliza los gastos de lo que se le dispersó
  REVISAR_LEGALIZACION:   'REVISAR_LEGALIZACION',
  APROBAR_LEGALIZACION:   'APROBAR_LEGALIZACION',
  ENVIAR_CONTABILIDAD:    'ENVIAR_CONTABILIDAD',
  NOTIFICACIONES:         'VER_NOTIFICACIONES_ANTICIPO',

  // ─── Tabs dentro de la página de anticipos ───
  TAB_PENDIENTE:          'VER_ANTICIPO_TAB_PENDIENTE',
  TAB_APROBADA:           'VER_ANTICIPO_TAB_APROBADA',
  TAB_EN_DISTRIBUCION:    'VER_ANTICIPO_TAB_EN_DISTRIBUCION',
  TAB_ENVIADO_CONTA:      'VER_ANTICIPO_TAB_ENVIADO_CONTABILIDAD',
  TAB_LEGALIZACION:       'VER_ANTICIPO_TAB_LEGALIZACION',
  TAB_RECHAZADA:          'VER_ANTICIPO_TAB_RECHAZADA',

  // ─── Recibo de Caja (Tesorería) ───
  CREAR_RECIBO_CAJA:      'CREAR_RECIBO_CAJA',                  // Hacer RC desde la web (pestaña Nuevo recibo); sin él solo se ve el arqueo

  // ─── Recibos de cartera ───
  CREAR_RECIBO:           'CREAR_RECIBO',
  CONDICION_PAGO_RECIBO:  'SELECCIONAR_CONDICION_PAGO_RECIBO',

  // ─── Viáticos ───
  CREAR_VIATICO:          'CREAR_VIATICO',

  // ─── Relación de Conceptos ───
  CREAR_CONCEPTO:         'CREAR_CONCEPTO',
  EDITAR_CONCEPTO:        'EDITAR_CONCEPTO',
  ELIMINAR_CONCEPTO:      'ELIMINAR_CONCEPTO',

  // ─── Maestro de Cajas ───
  CREAR_CAJA:             'CREAR_CAJA',
  EDITAR_CAJA:            'EDITAR_CAJA',                        // Cubre editar y reactivar
  ELIMINAR_CAJA:          'ELIMINAR_CAJA',

  // ─── Maestro de Cuentas Bancarias ───
  CREAR_CUENTA_BANCARIA:  'CREAR_CUENTA_BANCARIA',
  EDITAR_CUENTA_BANCARIA: 'EDITAR_CUENTA_BANCARIA',              // Cubre editar y reactivar
  ELIMINAR_CUENTA_BANCARIA: 'ELIMINAR_CUENTA_BANCARIA',

  // ─── Módulos y Permisos ───
  // Un solo juego cubre módulos y permisos: crear un permiso dentro de un
  // módulo es "crear" en ese maestro.
  CREAR_MODULO:           'CREAR_MODULO',
  EDITAR_MODULO:          'EDITAR_MODULO',
  ELIMINAR_MODULO:        'ELIMINAR_MODULO',

  // ─── Maestro de Usuarios ───
  CREAR_USUARIO:          'CREAR_USUARIO',
  EDITAR_USUARIO:         'EDITAR_USUARIO',
  ELIMINAR_USUARIO:       'ELIMINAR_USUARIO',

  // ─── Maestro de Roles ───
  CREAR_ROL:              'CREAR_ROL',
  EDITAR_ROL:             'EDITAR_ROL',
  ELIMINAR_ROL:           'ELIMINAR_ROL',

  // ─── Descuentos Financieros ───
  CREAR_DESCUENTO:        'CREAR_DESCUENTO',
  EDITAR_DESCUENTO:       'EDITAR_DESCUENTO',
  ELIMINAR_DESCUENTO:     'ELIMINAR_DESCUENTO',

  // ─── Ferreganga (campañas) ───
  CREAR_CAMPANIA:         'CREAR_CAMPANIA',
  EDITAR_CAMPANIA:        'EDITAR_CAMPANIA',
  ELIMINAR_CAMPANIA:      'ELIMINAR_CAMPANIA',

  // ─── Análisis Financiero ───
  EXPORTAR_ANALISIS:      'EXPORTAR_ANALISIS_FINANCIERO',

  // ─── Entrega de Recaudo ───
  CONFIRMAR_ENTREGA:      'CONFIRMAR_ENTREGA_RECAUDO',
  RESOLVER_DIFERENCIA:    'RESOLVER_DIFERENCIA_RECAUDO',
  ANULAR_ENTREGA:         'ANULAR_ENTREGA_RECAUDO',
  EXPORTAR_ENTREGA:       'EXPORTAR_ENTREGA_RECAUDO',

  // ─── Traslado de Fondos ───
  CREAR_TRASLADO_FONDOS:  'CREAR_TRASLADO_FONDOS',

  // ─── Interfaz Contable Vehículos ───
  CREAR_INTERFAZ_CONTABLE:    'CREAR_INTERFAZ_CONTABLE',
  EDITAR_INTERFAZ_CONTABLE:   'EDITAR_INTERFAZ_CONTABLE',
  ELIMINAR_INTERFAZ_CONTABLE: 'ELIMINAR_INTERFAZ_CONTABLE',

  // ─── Egresos Fijos ───
  EDITAR_EGRESOS_FIJOS:       'EDITAR_EGRESOS_FIJOS',
} as const

export type PermisoCodigo = typeof PERMISOS[keyof typeof PERMISOS]
