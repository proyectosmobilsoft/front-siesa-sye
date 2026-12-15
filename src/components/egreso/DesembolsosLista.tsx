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
  /** Para paneles anchos: las tres cifras del resumen en una sola fila en vez de 2 + 1. */
  resumenEnFila?: boolean
}

const soloFecha = (texto: string) => texto.slice(0, 10).split('-').reverse().join('/')

/**
 * Resumen de desembolsos de un egreso: total aprobado, desembolsado, saldo y cada PCE
 * con su fecha, valor y caja. Lo usan el panel de documentos, la fila de egresos y el detalle.
 */
export const DesembolsosLista = ({ anticipoId, className, compacto = false, resumenEnFila = false }: DesembolsosListaProps) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['anticipo-desembolsos', anticipoId],
    queryFn: () => anticiposOperativosApi.desembolsosSolicitud(anticipoId),
    staleTime: 30 * 1000,
  })

  if (isLoading) return <p className="text-xs text-muted-foreground">Cargando desembolsos…</p>
  if (error) return <p role="alert" className="text-xs text-destructive">No se pudieron cargar los desembolsos</p>
  if (!data) return null

  const saldo = data.saldo_pendiente
  const porcentaje = data.valor_total > 0 ? Math.min(100, Math.round((data.valor_desembolsado / data.valor_total) * 100)) : 0

  return (
    <div className={cn('space-y-3', className)}>
      {compacto ? (
        <div className="space-y-2 rounded-xl border border-border/70 bg-muted/30 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Desembolsado</span>
            <span className="font-mono text-base font-bold tabular-nums">{formatters.currency(data.valor_desembolsado)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-border/70" role="progressbar" aria-valuenow={porcentaje} aria-valuemin={0} aria-valuemax={100}>
            <div className={cn('h-full rounded-full', saldo > 0 ? 'bg-destructive' : 'bg-emerald-500')} style={{ width: `${porcentaje}%` }} />
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-muted-foreground">de {formatters.currency(data.valor_total)} aprobado</span>
            <span className={cn('font-semibold', saldo > 0 ? 'text-destructive' : 'text-emerald-600')}>
              {saldo > 0 ? `Falta ${formatters.currency(saldo)}` : '✓ Completo'}
            </span>
          </div>
        </div>
      ) : (
        <ModalResumen
          className={resumenEnFila ? 'sm:grid-cols-3 sm:[&>*]:col-span-1' : undefined}
          items={[
            { label: 'Total aprobado', value: formatters.currency(data.valor_total) },
            { label: 'Desembolsado', value: formatters.currency(data.valor_desembolsado) },
            {
              label: 'Saldo pendiente',
              value: formatters.currency(saldo),
              tono: saldo > 0 ? 'alerta' : 'exito',
              destacado: true,
            },
          ]}
        />
      )}

      {data.desembolsos.length === 0 ? (
        <p className="text-xs italic text-muted-foreground">Aún no hay desembolsos registrados.</p>
      ) : compacto ? (
        <ul className="divide-y divide-border/60 rounded-xl border border-border/70 bg-background">
          {data.desembolsos.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate font-mono text-xs font-semibold">{d.pce_docto ?? '—'}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {d.fecha_entrega ? soloFecha(d.fecha_entrega) : formatters.dateTime(d.created_at)} · Caja {d.caja_co ?? '—'}
                </p>
              </div>
              <span className="shrink-0 font-mono text-xs font-bold tabular-nums">{formatters.currency(d.valor)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border/70 bg-background">
          <table data-sin-filtros className="w-full text-xs">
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
