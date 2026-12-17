import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileText, Loader2, Printer } from 'lucide-react'
import { anticiposOperativosApi } from '@/api/anticiposOperativos'
import { Button } from '@/components/ui/button'
import { FechaInput } from '@/components/ui/fecha-input'
import { Select } from '@/components/ui/select'
import { aviso } from '@/store/avisosStore'

const sumarDias = (iso: string, n: number) => {
    const d = new Date(`${iso}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + n)
    return d.toISOString().slice(0, 10)
}
const hoyLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
/** Lunes y sábado de la semana que contiene `iso`. */
const semanaDeIso = (iso: string) => {
    const d = new Date(`${iso}T00:00:00Z`)
    const lunes = sumarDias(iso, -((d.getUTCDay() + 6) % 7))
    return { desde: lunes, hasta: sumarDias(lunes, 5) }
}

/** Imprime el PDF del cuadre semanal (el mismo de Vehiman): rápido con el botón «Cuadre semanal», o con fechas elegidas. */
export const CuadrePdfBarra = () => {
    const personas = useQuery({ queryKey: ['anticipos-operativos', 'dispersion', 'cuadre-personas'], queryFn: anticiposOperativosApi.cuadrePersonas, staleTime: 5 * 60 * 1000 })
    const semana = semanaDeIso(hoyLocal())
    const [desde, setDesde] = useState(semana.desde)
    const [hasta, setHasta] = useState(semana.hasta)
    const [usuarioId, setUsuarioId] = useState('')
    const [generando, setGenerando] = useState(false)
    useEffect(() => { if (!usuarioId && personas.data?.length) setUsuarioId(String(personas.data[0].id)) }, [personas.data, usuarioId])

    const imprimir = async (d: string, h: string) => {
        if (!usuarioId) return aviso.error('Seleccione el personal')
        if (d > h) return aviso.error('La fecha final debe ser igual o posterior a la inicial')
        setGenerando(true)
        try {
            const url = URL.createObjectURL(await anticiposOperativosApi.cuadreSemanalPdf(d, h, Number(usuarioId)))
            window.open(url, '_blank', 'noopener')
            setTimeout(() => URL.revokeObjectURL(url), 60_000)
        } catch {
            aviso.error('No se pudo generar el PDF del cuadre')
        } finally {
            setGenerando(false)
        }
    }
    const rapido = () => { setDesde(semana.desde); setHasta(semana.hasta); void imprimir(semana.desde, semana.hasta) }

    return (
        <section className="nu-card space-y-3 p-4">
            <div className="flex items-center gap-2 text-sm font-bold"><FileText className="h-4 w-4 text-primary" /> Cuadre semanal en PDF</div>
            <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold">Desde<FechaInput value={desde} onChange={setDesde} /></label>
                <label className="flex flex-col gap-1 text-xs font-semibold">Hasta<FechaInput value={hasta} onChange={setHasta} /></label>
                <label className="flex min-w-48 flex-col gap-1 text-xs font-semibold">Personal
                    <Select value={usuarioId} onChange={(e) => setUsuarioId(e.target.value)}>
                        <option value="">Selecciona…</option>
                        {(personas.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                    </Select>
                </label>
                <Button variant="outline" disabled={generando || !usuarioId} onClick={() => void imprimir(desde, hasta)}>
                    {generando ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Printer className="mr-1.5 h-4 w-4" />} Imprimir PDF
                </Button>
                <Button disabled={generando || !usuarioId} onClick={rapido} title="De lunes a sábado de esta semana">
                    <FileText className="mr-1.5 h-4 w-4" /> Cuadre semanal
                </Button>
            </div>
            <p className="text-xs text-muted-foreground">«Cuadre semanal» imprime de una vez el lunes–sábado de esta semana para la persona elegida. Con las fechas puedes sacar cualquier otro rango.</p>
        </section>
    )
}
