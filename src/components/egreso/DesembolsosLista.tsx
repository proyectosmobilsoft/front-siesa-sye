import { useQuery } from '@tanstack/react-query'
import { anticiposOperativosApi } from '@/api/anticiposOperativos'
import { ModalResumen } from '@/components/ui/modal-kit'
import { cn } from '@/lib/utils'
import { formatters } from '@/utils/formatters'

interface DesembolsosListaProps {
  anticipoId: number
  className?: string
  /** Versión para paneles estrechos: sin scroll, cifras en una fila y menos columnas. */
  compacto?: boolean
}

const soloFecha = (texto: string) => texto.slice(0, 10).split('-').reverse().join('/')

/**
 * Resumen de desembolsos de un egreso: total aprobado, desembolsado, saldo y cada PCE
 * con su fecha, valor y caja. Lo usan el panel de documentos, la fila de egresos y el detalle.
 */
export const DesembolsosLista = ({ anticipoId, className, compacto = false }: DesembolsosListaProps) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['anticipo-desembolsos', anticipoId],
    queryFn: () => anticiposOperativosApi.desembolsosSolicitud(anticipoId),
    staleTime: 30 * 1000,
  })

  if (isLoading) return <p className="text-xs text-muted-foreground">Cargando desembolsos…</p>
  if (error) return <p role="alert" className="text-xs text-destructive">No se pudieron cargar los desembolsos</p>
  if (!data) return null

  const saldo = data.saldo_pendiente

  return (
    <div className={cn('space-y-3', className)}>
      {compacto ? (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-muted/40 px-2 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Aprobado</p>
            <p className="font-mono text-xs font-bold tabular-nums">{formatters.currency(data.valor_total)}</p>
          </div>
          <div className="rounded-lg bg-muted/40 px-2 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Desembolsado</p>
            <p className="font-mono text-xs font-bold tabular-nums">{formatters.currency(data.valor_desembolsado)}</p>
          </div>
          <div className={cn('rounded-lg px-2 py-2', saldo > 0 ? 'bg-destructive/10' : 'bg-emerald-500/10')}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{saldo > 0 ? 'Saldo' : 'Completo'}</p>
            <p className={cn('font-mono text-xs font-bold tabular-nums', saldo > 0 ? 'text-destructive' : 'text-emerald-600')}>{formatters.currency(saldo)}</p>
          </div>
        </div>
      ) : (
        <ModalResumen
          items={[
            { label: 'Total aprobado', value: formatters.currency(data.valor_total) },
            { label: 'Desembolsado', value: formatters.currency(data.valor_desembolsado) },
            {
              label: saldo > 0 ? 'Saldo pendiente' : 'Completo',
              value: formatters.currency(saldo),
              tono: saldo > 0 ? 'alerta' : 'exito',
              destacado: true,
            },
          ]}
        />
      )}

      {data.desembolsos.length === 0 ? (
        <p className="text-xs italic text-muted-foreground">Aún no hay desembolsos registrados.</p>
      ) : (
        <div className={cn('rounded-xl border border-border/70 bg-background', compacto ? 'overflow-hidden' : 'overflow-x-auto')}>
          <table className={cn('w-full', compacto ? 'text-[11px]' : 'text-xs')}>
            <thead className="bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                {!compacto && <th className="px-3 py-2 text-left font-semibold">#</th>}
                <th className="px-3 py-2 text-left font-semibold">Fecha</th>
                <th className="px-3 py-2 text-right font-semibold">Valor</th>
                <th className="px-3 py-2 text-left font-semibold">Caja</th>
                <th className="px-3 py-2 text-left font-semibold">PCE</th>
                {!compacto && <th className="px-3 py-2 text-left font-semibold">Registró</th>}
              </tr>
            </thead>
            <tbody>
              {data.desembolsos.map((d, indice) => (
                <tr key={d.id} className="border-t border-border/50">
                  {!compacto && <td className="px-3 py-2 font-mono text-muted-foreground">{indice + 1}</td>}
                  <td className="whitespace-nowrap px-3 py-2 font-mono">
                    {d.fecha_entrega ? soloFecha(d.fecha_entrega) : formatters.dateTime(d.created_at)}
                    {d.fecha_entrega && !compacto && (
                      <span className="block text-[10px] text-muted-foreground">
                        registrado {formatters.dateTime(d.created_at)}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">{formatters.currency(d.valor)}</td>
                  <td className="px-3 py-2">{compacto ? (d.caja_co ?? '—') : (d.caja_nombre ?? d.caja_co ?? '—')}</td>
                  <td className="px-3 py-2 font-mono font-semibold">{d.pce_docto ?? '—'}</td>
                  {!compacto && <td className="px-3 py-2">{d.usuario_nombre ?? '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
