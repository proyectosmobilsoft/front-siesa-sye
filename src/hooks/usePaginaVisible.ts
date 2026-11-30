import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from 'react'
import { useQueryClient, type QueryKey } from '@tanstack/react-query'

/**
 * ¿La página se está viendo? Sirve para que las consultas periódicas (tiempo real) solo corran cuando
 * alguien mira, y se pongan al día al instante cuando se vuelve a mirar.
 *
 * Una página NO está visible si:
 *  - su pestaña interna (PestanasPanels) no es la activa: sigue montada pero oculta, o
 *  - la pestaña del navegador está en segundo plano / la ventana minimizada.
 */

/** PestanasPanels lo provee por pestaña; fuera de él (menú lateral, header) vale true. */
export const PestanaActivaContext = createContext(true)

const suscribir = (aviso: () => void) => {
    document.addEventListener('visibilitychange', aviso)
    return () => document.removeEventListener('visibilitychange', aviso)
}
const documentoVisible = () => document.visibilityState === 'visible'

export function usePaginaVisible(): boolean {
    const pestanaActiva = useContext(PestanaActivaContext)
    const navegadorVisible = useSyncExternalStore(suscribir, documentoVisible, () => true)
    return pestanaActiva && navegadorVisible
}

/** Ejecuta `alVolver` cada vez que la página pasa de oculta a visible (no en el primer render). */
export function useAlVolverVisible(alVolver: () => void) {
    const visible = usePaginaVisible()
    const anterior = useRef(visible)
    const fn = useRef(alVolver)
    fn.current = alVolver
    useEffect(() => {
        if (visible && !anterior.current) fn.current()
        anterior.current = visible
    }, [visible])
}

/**
 * Consulta periódica para código imperativo (fetch + setState):
 * corre al montar, cada `intervaloMs` mientras la página esté visible, se pausa oculta
 * y se pone al día apenas vuelve a verse.
 *  - `clave`: si cambia (p. ej. la fecha filtrada) consulta de inmediato y reinicia el intervalo.
 *  - Si `consultar` devuelve una promesa, no lanza otra mientras la anterior no termine (SIESA lento).
 */
export function useSondeo(
    consultar: () => unknown,
    intervaloMs: number,
    { habilitado = true, clave }: { habilitado?: boolean; clave?: unknown } = {},
) {
    const visible = usePaginaVisible()
    const fn = useRef(consultar)
    fn.current = consultar
    const enCurso = useRef(false)

    useEffect(() => {
        if (!habilitado || !visible) return
        const tick = () => {
            if (enCurso.current) return
            const r = fn.current()
            if (r instanceof Promise) {
                enCurso.current = true
                r.finally(() => { enCurso.current = false })
            }
        }
        // Al montar, al volver a verse o al cambiar la clave: consulta ya, sin esperar el primer intervalo.
        tick()
        const timer = window.setInterval(tick, intervaloMs)
        return () => window.clearInterval(timer)
    }, [habilitado, visible, intervaloMs, clave])
}

/**
 * Para React Query:
 *   refetchInterval: useIntervaloVisible(30_000, ['mi-modulo'])
 * Devuelve el intervalo solo con la página visible (si no, false = pausado) y, al volver a verse,
 * refresca ya las consultas cuya clave empieza por `queryKey`.
 */
export function useIntervaloVisible(intervaloMs: number, queryKey?: QueryKey): number | false {
    const visible = usePaginaVisible()
    const queryClient = useQueryClient()
    useAlVolverVisible(() => {
        if (queryKey) void queryClient.refetchQueries({ queryKey, type: 'active' })
    })
    return visible ? intervaloMs : false
}
