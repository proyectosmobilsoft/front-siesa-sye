import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { anticiposOperativosApi } from '@/api/anticiposOperativos'
import type { AnticipoOperativo, CajaDesembolso } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  ModalAcciones, ModalAviso, ModalCampo, ModalResumen, ModalSeccion, campoClase,
} from '@/components/ui/modal-kit'
import { Select } from '@/components/ui/select'
import { aviso } from '@/store/avisosStore'
import { formatters } from '@/utils/formatters'

interface DesembolsoModalProps {
  anticipo: AnticipoOperativo
  onClose: () => void
  onSaved: () => void
}

const pad = (n: number) => String(n).padStart(2, '0')
const fechaIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
/** Lunes de la semana en curso: límite inferior de la fecha de entrega. */
const lunesDeEstaSemana = (hoy: Date) => {
  const lunes = new Date(hoy)
  lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7))
  return lunes
}

const mensajeError = (err: unknown, fallback: string): string => {
  const respuesta = (err as { response?: { data?: { message?: string } } }).response
  return respuesta?.data?.message || fallback
}

export function DesembolsoModal({ anticipo, onClose, onSaved }: DesembolsoModalProps) {
  const valorTotal = anticipo.valor_aprobado ?? anticipo.valor_solicitado
  const yaDesembolsado = anticipo.valor_desembolsado ?? 0
  // Saldo pendiente: lo calcula la API; si no viene, se asume el valor total.
  const saldo = anticipo.saldo_pendiente ?? valorTotal
  const [idCaja, setIdCaja] = useState<CajaDesembolso['id_caja'] | ''>('')
  // Se guardan solo dígitos; el campo muestra el valor con separadores de miles.
  const [montoTexto, setMontoTexto] = useState(String(Math.floor(saldo)))
  const hoy = new Date()
  const hoyTexto = fechaIso(hoy)
  const minFecha = fechaIso(lunesDeEstaSemana(hoy))
  const [fechaEntrega, setFechaEntrega] = useState(hoyTexto)
  const fechaValida = !!fechaEntrega && fechaEntrega >= minFecha && fechaEntrega <= hoyTexto
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const autorizada = anticipo.estado.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase() === 'AUTORIZADA'
  const { data: cajas, isFetching, error: errorCajas, refetch } = useQuery({
    queryKey: ['cajas-desembolso'],
    queryFn: anticiposOperativosApi.cajasDesembolso,
    staleTime: 0,
    retry: false,
  })

  const monto = montoTexto ? Number(montoTexto) : 0
  const montoValido = Number.isFinite(monto) && monto >= 1 && monto <= saldo + 0.001
  const cargada = !isFetching && !errorCajas && !!cajas
  const ningunaAlcanza = cargada && montoValido && cajas!.every((caja) => caja.saldo_efectivo < monto)
  const cajaElegida = cargada && montoValido
    ? cajas!.find((caja) => caja.id_caja === idCaja && caja.saldo_efectivo + 0.001 >= monto)
    : undefined

  const guardar = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (guardando || !cajaElegida || !fechaValida) return
    setGuardando(true)
    setError(null)
    // La pestaña se abre antes de la petición para que el navegador no la bloquee como ventana emergente.
    const ventana = window.open('', '_blank')
    try {
      const resultado = await anticiposOperativosApi.desembolsarParcial(anticipo.id, cajaElegida.id_caja, monto, fechaEntrega)
      aviso.exito(`Desembolsado ${formatters.currency(monto)}: ${resultado.pce_docto ?? resultado.docto}`)
      try {
        const url = URL.createObjectURL(await anticiposOperativosApi.desembolsoPdf(anticipo.id))
        if (ventana) ventana.location.href = url
        setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000)
      } catch {
        ventana?.close()
        aviso.error('Se desembolsó, pero no se pudo abrir el PDF del PCE')
      }
      onSaved()
    } catch (err: unknown) {
      ventana?.close()
      setError(mensajeError(err, 'No se pudo desembolsar el egreso'))
    } finally {
      setGuardando(false)
    }
  }

  const dejarEnEspera = async () => {
    if (guardando || !autorizada || !ningunaAlcanza) return
    setGuardando(true)
    setError(null)
    try {
      await anticiposOperativosApi.cambiarEstado(anticipo.id, {
        estado: 'ESPERA EFECTIVO',
        observacion: 'Sin efectivo en caja: en espera de efectivo',
      })
      aviso.exito(`Egreso ${anticipo.numero_anticipo} en espera de efectivo`)
      onSaved()
    } catch (err: unknown) {
      setError(mensajeError(err, 'No se pudo dejar el egreso en espera'))
    } finally {
      setGuardando(false)
    }
  }

  const lunes = lunesDeEstaSemana(hoy)
  const lunesTexto = `${pad(lunes.getDate())}/${pad(lunes.getMonth() + 1)}/${lunes.getFullYear()}`

  return (
    <Modal
      isOpen
      onClose={() => { if (!guardando) onClose() }}
      title="Desembolsar egreso"
      subtitle={`${anticipo.numero_anticipo} · ${anticipo.usuario_nombre ?? ''}`}
      className="max-w-lg"
    >
      <form onSubmit={guardar} className="space-y-6">
        <ModalResumen
          items={[
            { label: 'Valor aprobado', value: formatters.currency(valorTotal) },
            { label: 'Ya desembolsado', value: formatters.currency(yaDesembolsado) },
            { label: 'Saldo pendiente', value: formatters.currency(saldo), tono: saldo > 0 ? 'alerta' : 'exito', destacado: true },
          ]}
        />

        <ModalSeccion titulo="Cuánto y cuándo">
          <div className="grid gap-4 sm:grid-cols-2">
            <ModalCampo
              id="monto-desembolso"
              label="Monto a desembolsar"
              error={!montoValido ? `Debe estar entre $1 y ${formatters.currency(saldo)}` : undefined}
            >
              <input
                id="monto-desembolso"
                type="text"
                inputMode="numeric"
                value={montoTexto ? Number(montoTexto).toLocaleString('es-CO') : ''}
                onChange={(event) => {
                  const soloDigitos = event.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
                  setMontoTexto(soloDigitos)
                  setError(null)
                }}
                disabled={guardando}
                className={campoClase + ' font-mono font-semibold tabular-nums'}
              />
            </ModalCampo>

            <ModalCampo
              id="fecha-entrega"
              label="Fecha de entrega"
              error={!fechaValida ? 'Entre el lunes de esta semana y hoy' : undefined}
              ayuda={`Desde el ${lunesTexto} hasta hoy. Va al PCE en SIESA.`}
            >
              <input
                id="fecha-entrega"
                type="date"
                min={minFecha}
                max={hoyTexto}
                value={fechaEntrega}
                onChange={(event) => { setFechaEntrega(event.target.value); setError(null) }}
                disabled={guardando}
                className={campoClase}
              />
            </ModalCampo>
          </div>
        </ModalSeccion>

        <ModalSeccion titulo="Caja de salida">
          <ModalCampo
            id="caja-desembolso"
            label="¿De qué caja sale el efectivo?"
            error={
              errorCajas
                ? mensajeError(errorCajas, 'No se pudieron cargar las cajas')
                : ningunaAlcanza
                  ? 'Ninguna caja tiene efectivo suficiente para este monto'
                  : undefined
            }
          >
            <Select
              id="caja-desembolso"
              value={idCaja}
              onChange={(event) => { setIdCaja(event.target.value as CajaDesembolso['id_caja'] | ''); setError(null) }}
              disabled={isFetching || !!errorCajas || guardando || !cajas?.length}
            >
              <option value="">{isFetching ? 'Cargando cajas…' : 'Selecciona una caja'}</option>
              {cajas?.map((caja) => (
                <option key={caja.id_caja} value={caja.id_caja} disabled={montoValido && caja.saldo_efectivo + 0.001 < monto}>
                  {caja.nombre} — efectivo {formatters.currency(caja.saldo_efectivo)}{montoValido && caja.saldo_efectivo + 0.001 < monto ? ' (insuficiente)' : ''}
                </option>
              ))}
            </Select>
          </ModalCampo>
          {errorCajas && (
            <Button type="button" variant="outline" size="sm" onClick={() => { void refetch() }}>Reintentar cargar cajas</Button>
          )}
        </ModalSeccion>

        <ModalAviso tono="info">
          Se generará en SIESA un PCE por <strong>{formatters.currency(montoValido ? monto : 0)}</strong>: débito a Anticipos camiones a nombre del solicitante y crédito a la caja elegida.
        </ModalAviso>

        {error && <ModalAviso tono="error">{error}</ModalAviso>}

        <ModalAcciones>
          <Button type="button" variant="outline" onClick={onClose} disabled={guardando}>Cancelar</Button>
          {ningunaAlcanza && autorizada && (
            <Button type="button" variant="outline" onClick={dejarEnEspera} disabled={guardando}>
              {guardando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Dejar en espera de efectivo
            </Button>
          )}
          <Button type="submit" disabled={guardando || !cajaElegida || !fechaValida}>
            {guardando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {yaDesembolsado > 0 ? 'Desembolsar más' : 'Desembolsar'}{montoValido ? ` ${formatters.currency(monto)}` : ''}
          </Button>
        </ModalAcciones>
      </form>
    </Modal>
  )
}
