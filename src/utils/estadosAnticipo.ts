// Nombres de estado del anticipo/egreso según el documento de Requerimientos de Flota (sección 4.3):
// Creado · Solicitado · Aprobado · Desembolsado · Dispersado · Registrado · En legalización · Autorizado · Saldado / cerrado.
// Solo cambia lo que se ve en pantalla: los valores guardados en la BD y la API siguen igual.

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim().replace(/_/g, ' ')

const ETIQUETAS: Record<string, string> = {
    // Solicitud del egreso
    PENDIENTE: 'Solicitado',
    AUTORIZADA: 'Aprobado',
    APROBADA: 'Aprobado por tesorería',
    'APROBADO TOTAL': 'Aprobado por tesorería',
    'APROBADO PARCIAL': 'Aprobado por tesorería',
    'ESPERA EFECTIVO': 'Aprobado · espera efectivo',
    PARCIAL: 'Desembolsado parcial',
    DESEMBOLSADO: 'Desembolsado',
    RECIBIDO: 'Dispersado · recibido',
    DISPERSADO: 'Dispersado',
    'EN DISTRIBUCION': 'Dispersado',
    'EN LEGALIZACION': 'En legalización',
    'EN REVISION': 'En legalización',
    COMPLETADO: 'Saldado / cerrado',
    // Legalización del conductor
    'POR APROBAR': 'Registrado',
    REVISADO: 'En legalización',
    APROBADO: 'Autorizado',
    'ENVIADO CONTABILIDAD': 'Saldado / cerrado',
    // Finales negativos
    RECHAZADA: 'Rechazado',
    RECHAZADO: 'Rechazado',
    ANULADA: 'Anulado',
    ANULADO: 'Anulado',
    CANCELADO: 'Cancelado',
}

/** Etiqueta del documento para un estado guardado. Si no hay equivalencia, devuelve el texto original. */
export const etiquetaEstadoAnticipo = (estado?: string | null): string => {
    if (!estado) return ''
    return ETIQUETAS[sinTildes(estado)] ?? estado
}

/** Etiqueta para la fila de un conductor en "Distribución de recursos": el dinero ya fue dispersado, PENDIENTE = dispersado, aún sin pasar a recibido. */
export const etiquetaEstadoDispersion = (estado?: string | null): string => {
    if (!estado) return ''
    return sinTildes(estado) === 'PENDIENTE' ? 'Dispersado · pendiente' : etiquetaEstadoAnticipo(estado)
}
