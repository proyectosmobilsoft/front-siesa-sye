import { lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { Calculator, ListChecks, Loader2, Receipt, SlidersHorizontal, Truck, Wrench } from 'lucide-react'
import { usePermiso } from '@/hooks/usePermiso'
import { MarcoPestanas } from '@/components/ui/marco-pestanas'
import type { TabEgresosFijos } from './MaestroEgresosFijosPage'

// Todos los maestros del egreso en una sola página, con una sola barra de pestañas,
// en el orden lógico de configuración: tipos de camión → vehículos → conceptos → tarifas → cuenta contable → maquinaria.

const MaestroConceptosPage = lazy(() => import('./MaestroConceptosPage').then((m) => ({ default: m.MaestroConceptosPage })))
const MaestroEgresosFijosPage = lazy(() => import('./MaestroEgresosFijosPage').then((m) => ({ default: m.MaestroEgresosFijosPage })))
const InterfazContableVehiculosPage = lazy(() => import('./InterfazContableVehiculosPage').then((m) => ({ default: m.InterfazContableVehiculosPage })))
const MaestroMaquinariaPage = lazy(() => import('./MaestroMaquinariaPage').then((m) => ({ default: m.MaestroMaquinariaPage })))

type Pestana = TabEgresosFijos | 'conceptos' | 'cuentas' | 'maquinaria'

export const MaestroEgresoPage = () => {
    const { puede, P } = usePermiso()
    const [params, setParams] = useSearchParams()

    const pestanas = ([
        ['tipos', 'Tipos de camión', SlidersHorizontal, P.EGRESOS_FIJOS, 'Sencillo, doble troque…'],
        ['vehiculos', 'Vehículos', Truck, P.EGRESOS_FIJOS, 'Tipo de camión de cada placa'],
        ['conceptos', 'Conceptos', ListChecks, P.CONCEPTOS, 'Qué se puede gastar y si pide foto'],
        ['tarifas', 'Tarifas', Receipt, P.EGRESOS_FIJOS, 'Gastos fijos por tramo y tipo'],
        ['cuentas', 'Cuenta contable', Calculator, P.INTERFAZ_CONTABLE, 'Cuenta de gasto de cada placa'],
        ['maquinaria', 'Maquinaria', Wrench, P.MAQUINARIA, 'Equipos de Vehiman (consulta)'],
    ] as [Pestana, string, LucideIcon, string, string][]).filter(([, , , permiso]) => puede(permiso))

    const pedida = params.get('tab') as Pestana | null
    const activa = pestanas.find(([id]) => id === pedida)?.[0] ?? pestanas[0]?.[0]
    const elegir = (id: Pestana) => setParams({ tab: id }, { replace: true })

    if (!activa) return <p className="p-6 text-sm text-muted-foreground">No tienes permiso para ver los maestros de egreso.</p>

    return (
        <MarcoPestanas
            value={activa}
            onChange={elegir}
            items={pestanas.map(([id, etiqueta, icono, , titulo]) => ({ id, etiqueta, icono, titulo }))}
        >
            <Suspense fallback={<div className="py-16 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" /></div>}>
                {activa === 'conceptos' && <MaestroConceptosPage />}
                {(activa === 'tipos' || activa === 'vehiculos' || activa === 'tarifas') && <MaestroEgresosFijosPage tabExterna={activa} />}
                {activa === 'cuentas' && <InterfazContableVehiculosPage />}
                {activa === 'maquinaria' && <MaestroMaquinariaPage />}
            </Suspense>
        </MarcoPestanas>
    )
}
