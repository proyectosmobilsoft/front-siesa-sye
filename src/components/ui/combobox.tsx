import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ComboboxOption {
    value: string
    label: string
}

interface ComboboxProps {
    options: ComboboxOption[]
    value: string
    onChange: (value: string) => void
    placeholder?: string
    searchPlaceholder?: string
    emptyText?: string
    disabled?: boolean
    className?: string
}

const normalizar = (texto: string) =>
    texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export const Combobox = ({
    options,
    value,
    onChange,
    placeholder = 'Selecciona…',
    searchPlaceholder = 'Buscar…',
    emptyText = 'Sin resultados',
    disabled,
    className,
}: ComboboxProps) => {
    const [abierto, setAbierto] = useState(false)
    const [busqueda, setBusqueda] = useState('')
    const [activo, setActivo] = useState(0)
    const [posicion, setPosicion] = useState({ top: 0, left: 0, width: 260 })
    const contenedorRef = useRef<HTMLDivElement>(null)
    const botonRef = useRef<HTMLButtonElement>(null)
    const panelRef = useRef<HTMLDivElement>(null)
    const inputRef = useRef<HTMLInputElement>(null)

    const seleccionado = useMemo(
        () => options.find((o) => o.value === value) ?? null,
        [options, value]
    )

    const filtradas = useMemo(() => {
        const q = normalizar(busqueda.trim())
        if (!q) return options
        const tokens = q.split(/\s+/)
        return options.filter((o) => {
            const texto = normalizar(o.label)
            return tokens.every((t) => texto.includes(t))
        })
    }, [options, busqueda])

    const cerrar = () => {
        setAbierto(false)
        setBusqueda('')
    }

    const elegir = (val: string) => {
        onChange(val)
        cerrar()
        botonRef.current?.focus()
    }

    useEffect(() => {
        setActivo(0)
    }, [busqueda, abierto])

    useEffect(() => {
        if (abierto) inputRef.current?.focus()
    }, [abierto])

    useLayoutEffect(() => {
        if (!abierto) return
        const ubicar = () => {
            const rect = contenedorRef.current?.getBoundingClientRect()
            if (!rect) return
            const width = Math.min(Math.max(rect.width, 260), window.innerWidth - 16)
            const alto = panelRef.current?.offsetHeight ?? 290
            const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
            const abajo = rect.bottom + 6
            const top = abajo + alto > window.innerHeight - 8 ? Math.max(8, rect.top - alto - 6) : abajo
            setPosicion({ top, left, width })
        }
        ubicar()
        window.addEventListener('resize', ubicar)
        window.addEventListener('scroll', ubicar, true)
        return () => {
            window.removeEventListener('resize', ubicar)
            window.removeEventListener('scroll', ubicar, true)
        }
    }, [abierto])

    useEffect(() => {
        if (!abierto) return
        const cerrarSiAfuera = (e: MouseEvent) => {
            const objetivo = e.target as Node
            if (contenedorRef.current?.contains(objetivo) || panelRef.current?.contains(objetivo)) return
            cerrar()
        }
        const cerrarConEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                cerrar()
                botonRef.current?.focus()
            }
        }
        document.addEventListener('mousedown', cerrarSiAfuera)
        document.addEventListener('keydown', cerrarConEscape)
        return () => {
            document.removeEventListener('mousedown', cerrarSiAfuera)
            document.removeEventListener('keydown', cerrarConEscape)
        }
    }, [abierto])

    const onKeyDownInput = (e: ReactKeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActivo((i) => Math.min(i + 1, Math.max(filtradas.length - 1, 0)))
        } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActivo((i) => Math.max(i - 1, 0))
        } else if (e.key === 'Enter') {
            e.preventDefault()
            if (filtradas[activo]) elegir(filtradas[activo].value)
        }
    }

    return (
        <div ref={contenedorRef} className="relative">
            <button
                ref={botonRef}
                type="button"
                disabled={disabled}
                onClick={() => (abierto ? cerrar() : setAbierto(true))}
                aria-expanded={abierto}
                aria-haspopup="listbox"
                className={cn(
                    'flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-transparent bg-[var(--nu-fill)] px-3.5 py-2 text-left text-sm text-foreground transition-all hover:bg-[var(--nu-fill-2)] focus:border-primary focus:bg-card focus:outline-none focus:ring-4 focus:ring-[var(--nu-tint)] disabled:cursor-not-allowed disabled:opacity-50',
                    seleccionado && !disabled ? 'pr-14' : 'pr-9',
                    className
                )}
            >
                <span className={cn('truncate', !seleccionado && 'text-muted-foreground')}>
                    {seleccionado ? seleccionado.label : placeholder}
                </span>
            </button>
            {seleccionado && !disabled && (
                <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Limpiar selección"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                        e.stopPropagation()
                        onChange('')
                        cerrar()
                    }}
                    className="absolute right-8 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                    <X className="h-3.5 w-3.5" />
                </button>
            )}
            <ChevronDown
                className={cn(
                    'pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-55 transition-transform',
                    abierto && 'rotate-180'
                )}
            />
            {abierto &&
                createPortal(
                    <div
                        ref={panelRef}
                        onClick={(e) => e.stopPropagation()}
                        style={{ position: 'fixed', top: posicion.top, left: posicion.left, width: posicion.width }}
                        className="z-[10000] overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl"
                    >
                        <div className="relative border-b border-border p-2">
                            <Search className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                            <input
                                ref={inputRef}
                                type="text"
                                value={busqueda}
                                onChange={(e) => setBusqueda(e.target.value)}
                                onKeyDown={onKeyDownInput}
                                placeholder={searchPlaceholder}
                                autoComplete="off"
                                className="h-8 w-full rounded-lg bg-[var(--nu-fill)] pl-8 pr-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30"
                            />
                        </div>
                        <div role="listbox" className="max-h-60 overflow-y-auto p-1">
                            {filtradas.length === 0 ? (
                                <p className="px-3 py-4 text-center text-xs text-muted-foreground">{emptyText}</p>
                            ) : (
                                filtradas.map((opt, idx) => {
                                    const esElegida = opt.value === value
                                    const esActiva = idx === activo
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            role="option"
                                            aria-selected={esElegida}
                                            onMouseEnter={() => setActivo(idx)}
                                            onClick={() => elegir(opt.value)}
                                            className={cn(
                                                'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors',
                                                esActiva && 'bg-primary/10 text-primary',
                                                esElegida && !esActiva && 'font-semibold text-foreground',
                                                !esActiva && !esElegida && 'text-foreground hover:bg-muted'
                                            )}
                                        >
                                            <Check className={cn('h-3.5 w-3.5 shrink-0', esElegida ? 'opacity-100 text-primary' : 'opacity-0')} />
                                            <span className="truncate">{opt.label}</span>
                                        </button>
                                    )
                                })
                            )}
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    )
}
