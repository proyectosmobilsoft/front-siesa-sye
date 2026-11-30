import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

interface ProtectedRouteProps {
  permiso?: string
  /** Basta con tener uno de estos permisos. */
  algunPermiso?: string[]
  children: React.ReactNode
}

/**
 * Protege una ruta verificando que el usuario tiene el permiso requerido.
 * Si no lo tiene, redirige al Dashboard (siempre accesible).
 */
export const ProtectedRoute = ({ permiso, algunPermiso, children }: ProtectedRouteProps) => {
  const hasPermiso = useAuthStore((s) => s.hasPermiso)
  const permitido = algunPermiso ? algunPermiso.some((p) => hasPermiso(p)) : permiso ? hasPermiso(permiso) : true

  if (!permitido) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
