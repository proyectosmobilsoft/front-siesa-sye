import type jsPDF from 'jspdf'
import logoSye from '@/assets/logo-sye.png?inline'

/**
 * Formato común de los PDF (el del recibo de caja de SIESA): logo y datos de la compañía a la izquierda,
 * recuadro gris con el título y debajo un recuadro con el número/periodo, a la derecha.
 */
export const EMPRESA_PDF = {
  razonSocial: 'CI DISTRIBUCIONES SYE S.A.S.',
  lineas: ['Nit: 900323278', 'CALLE 80 43-36', 'Tel: 385 9833 - 356 0688 Fax:', 'Barranquilla'],
}

const LOGO_ANCHO = 104
const LOGO_ALTO = Math.round(LOGO_ANCHO * (161 / 312))
export const GRIS_ENCABEZADO: [number, number, number] = [200, 200, 200]

/** Dibuja el encabezado y devuelve la Y donde puede empezar el contenido. */
export function dibujarEncabezadoSye(pdf: jsPDF, margen: number, titulo: string, detalle: string): number {
  const ancho = pdf.internal.pageSize.getWidth()
  const anchoCaja = 250
  const xCaja = ancho - margen - anchoCaja
  pdf.addImage(logoSye, 'PNG', margen, 24, LOGO_ANCHO, LOGO_ALTO)
  pdf.setTextColor(0).setFont('helvetica', 'bold').setFontSize(10).text(EMPRESA_PDF.razonSocial, margen + LOGO_ANCHO + 10, 36)
  pdf.setFont('helvetica', 'normal').setFontSize(8.5)
  EMPRESA_PDF.lineas.forEach((l, i) => pdf.text(l, margen + LOGO_ANCHO + 10, 49 + i * 11))

  pdf.setDrawColor(0).setLineWidth(0.7).setFillColor(...GRIS_ENCABEZADO)
  pdf.roundedRect(xCaja, 26, anchoCaja, 22, 3, 3, 'FD')
  pdf.setFont('helvetica', 'bold').setFontSize(11).text(titulo, xCaja + anchoCaja / 2, 41, { align: 'center', maxWidth: anchoCaja - 8 })
  pdf.roundedRect(xCaja, 48, anchoCaja, 26, 3, 3, 'S')
  const tamano = pdf.setFont('helvetica', 'bold').setFontSize(11).getTextWidth(detalle) > anchoCaja - 10 ? 8 : 11
  pdf.setFontSize(tamano).text(detalle, xCaja + anchoCaja / 2, 65, { align: 'center', maxWidth: anchoCaja - 8 })
  pdf.setFont('helvetica', 'normal')
  return 24 + LOGO_ALTO + 14
}

/** Cuadro con borde redondeado y su rótulo recortando la línea superior ("Tercero", "Notas"...). */
export function cuadroConRotulo(pdf: jsPDF, x: number, y: number, w: number, h: number, rotulo?: string) {
  pdf.setDrawColor(0).setLineWidth(0.7).roundedRect(x, y, w, h, 3, 3, 'S')
  if (!rotulo) return
  pdf.setFont('helvetica', 'bold').setFontSize(9)
  const ancho = pdf.getTextWidth(rotulo) + 10
  pdf.setFillColor(255, 255, 255).rect(x + 24, y - 5, ancho, 10, 'F')
  pdf.setTextColor(0).text(rotulo, x + 29, y + 3)
  pdf.setFont('helvetica', 'normal')
}
