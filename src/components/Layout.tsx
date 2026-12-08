import { useEffect, type ReactNode } from 'react'
import { Outlet, useLocation } from '@/nav'
import Header from './Header'
import Footer from './Footer'
import PatioConstructorBanner from './PatioConstructorBanner'
import Toast from './Toast'
import Icon from './Icon'
import MobileBottomNav from './MobileBottomNav'
import { useApp } from '@/context/AppContext'
import { isAdvisorChatEnabled } from '@/lib/env'
import AdvisorWidget from './advisor/AdvisorWidget'

export default function Layout({ children }: { children?: ReactNode } = {}) {
  const { mode } = useApp()
  const { pathname, hash } = useLocation()

  useEffect(() => {
    // Si la URL trae un ancla (#seccion), desplázate a ella; si no, arriba.
    if (hash) {
      const el = document.getElementById(hash.slice(1))
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])

  // El botón de ayuda genérico no debe estorbar en grillas de producto. El
  // asistente de compra sí va en todas las páginas del Layout: en la ficha y
  // la búsqueda es donde más ayuda (usa el SKU/búsqueda como contexto).
  // Apagado (sin BFF o sin VITE_ADVISOR_CHAT_ENABLED) todo queda como antes.
  const advisorOn = isAdvisorChatEnabled()
  const hideChat = !advisorOn && /^\/(categoria|categorias|buscar|ofertas|favoritos|producto)(\/|$)/.test(pathname)

  return (
    <div className={`app app--${mode}`}>
      <a href="#main" className="skip-link">Saltar al contenido</a>
      <Header />
      {mode === 'b2b' && (
        <div className="modebanner">
          Estás navegando en modo <strong>Empresas</strong>: precios netos,
          descuentos por volumen y cotización en línea.
        </div>
      )}
      <main className="main" id="main">
        {children ?? <Outlet />}
      </main>
      <PatioConstructorBanner />
      <Footer />
      <Toast />
      {!hideChat &&
        (advisorOn ? (
          <AdvisorWidget />
        ) : (
          <a href="#chat" className="chatfab" aria-label="Chat de ayuda">
            <Icon name="chat" />
          </a>
        ))}
      <MobileBottomNav />
    </div>
  )
}
