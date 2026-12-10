import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import '@fontsource/ubuntu/400.css'
import '@fontsource/ubuntu/500.css'
import '@fontsource/ubuntu/700.css'
import './index.css'

// Tras un despliegue, una pestaña que ya estaba abierta pide archivos (pantallas, exceljs…) que cambiaron de
// nombre y ya no existen. Vite avisa con `vite:preloadError`: se recarga la página una sola vez para traer la versión nueva.
window.addEventListener('vite:preloadError', () => {
    if (sessionStorage.getItem('recarga-por-version') === '1') return
    sessionStorage.setItem('recarga-por-version', '1')
    window.location.reload()
})
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('recarga-por-version'), 10000))

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
)
