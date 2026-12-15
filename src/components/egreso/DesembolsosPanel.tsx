import { useQuery } from '@tanstack/react-query'
import { Wallet } from 'lucide-react'
import { anticiposOperativosApi } from '@/api/anticiposOperativos'
import type { AnticipoOperativo } from '@/api/types'
import { Button } from '@/components/ui/button'
import { DesembolsosLista } from './DesembolsosLista'

interface DesembolsosPanelProps {
  anticipo: AnticipoOperativo
  totalColumnas: number
  puedeDesembolsar: boolean
  onDesembolsarMas: () => void
}

/** Fila expandible de un egreso con sus desembolsos y, si queda saldo, la acción "Desembolsar más". */
export const DesembolsosPanel = ({ anticipo, totalColumnas, puedeDesembolsar, onDesembolsarMas }: DesembolsosPanelProps) => {
  const { data } = useQuery({
    queryKey: ['anticipo-desembolsos', anticipo.id],
    queryFn: () => anticiposOperativosApi.desembolsosSolicitud(anticipo.id),
    staleTime: 30 * 1000,
  })
  const conSaldo = (data?.saldo_pendiente ?? 0) > 0

  return (
    <tr>
      <td colSpan={totalColumnas} className="p-0">
        <div className="border-t border-primary/10 bg-muted/30 px-6 py-4">
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10">
              <Wallet className="h-3.5 w-3.5 text-primary" />
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider text-foreground">Desembolsos</span>
          </div>

          <DesembolsosLista anticipoId={anticipo.id} resumenEnFila />

          {conSaldo && puedeDesembolsar && (
            <div className="mt-3 flex justify-end">
              <Button size="sm" variant="outline" className="h-8 rounded-lg text-xs font-semibold" onClick={onDesembolsarMas}>
                Desembolsar más
              </Button>
            </div>
          )}
        </div>
      </td>
    </tr>
  )
}
