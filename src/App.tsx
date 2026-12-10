import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import Layout from './components/Layout'
import CategoryPage from './views/CategoryPage'
import ProductPage from './views/ProductPage'
import CartPage from './views/CartPage'
import CheckoutPage from './views/CheckoutPage'
import QuotePage from './views/QuotePage'
import LoginPage from './views/LoginPage'
import OrdersPage from './views/OrdersPage'
import SearchPage from './views/SearchPage'
import WishlistPage from './views/WishlistPage'
import AccountPage from './views/AccountPage'
import ListsPage from './views/ListsPage'
import StoresPage from './views/StoresPage'
import TrackingPage from './views/TrackingPage'
import CategoriesPage from './views/CategoriesPage'
import ContactPage from './views/ContactPage'
import NotFoundPage from './views/NotFoundPage'
import CmsPageView from './cms/render/CmsPageView'
import CmsHomeView from './cms/render/CmsHomeView'
import { BUNDLED_PAGES } from './cms/paginas'

/** SPA de Vite (sin servidor): las páginas de contenido usan la copia incluida del CMS. */
function BundledPage({ slug }: { slug: string }) {
  return <CmsPageView page={BUNDLED_PAGES[slug]} />
}

/** /legal y /legal/:doc — documento desconocido → Términos y condiciones. */
function BundledLegal() {
  const { doc = 'terminos' } = useParams()
  const page = BUNDLED_PAGES[`/legal/${doc}`]
  if (!page) return <Navigate to="/legal/terminos" replace />
  return <CmsPageView page={page} />
}

export default function App() {
  return (
    <Routes>
      {/* Carro y checkout fuera del Layout: foco en comprar, sin distracciones */}
      <Route path="carro" element={<CartPage />} />
      <Route path="checkout" element={<CheckoutPage />} />

      {/* El CMS admin vive en el repo `cms-front` (conectado directo a
          cms-service). Este front público solo consume contenido publicado
          vía web-bff-service. Ver docs/CONTRATOS-BFF.md §9. */}
      <Route element={<Layout />}>
        <Route index element={<CmsHomeView page={BUNDLED_PAGES['/']} />} />
        <Route path="categorias" element={<CategoriesPage />} />
        <Route path="en-tienda" element={<BundledPage slug="/en-tienda" />} />
        <Route path="categoria/:slug" element={<CategoryPage />} />
        <Route path="producto/:id" element={<ProductPage />} />
        <Route path="buscar" element={<SearchPage />} />
        <Route path="empresas" element={<BundledPage slug="/empresas" />} />
        <Route path="empresas/credito" element={<BundledPage slug="/empresas/credito" />} />
        <Route path="cotizacion" element={<QuotePage />} />
        <Route path="ofertas" element={<BundledPage slug="/ofertas" />} />
        <Route path="inspiracion" element={<BundledPage slug="/inspiracion" />} />
        <Route path="tiendas" element={<StoresPage />} />
        <Route path="servicios" element={<BundledPage slug="/servicios" />} />
        <Route path="ayuda" element={<BundledPage slug="/ayuda" />} />
        <Route path="contacto" element={<ContactPage />} />
        <Route path="gift-cards" element={<BundledPage slug="/gift-cards" />} />
        <Route path="trabaja-con-nosotros" element={<BundledPage slug="/trabaja-con-nosotros" />} />
        <Route path="legal" element={<BundledLegal />} />
        <Route path="legal/:doc" element={<BundledLegal />} />
        <Route path="nosotros" element={<BundledPage slug="/nosotros" />} />
        <Route path="seguimiento" element={<TrackingPage />} />
        <Route path="ingresar" element={<LoginPage />} />
        <Route path="mis-pedidos" element={<OrdersPage />} />
        <Route path="favoritos" element={<WishlistPage />} />
        <Route path="cuenta" element={<AccountPage />} />
        <Route path="listas" element={<ListsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
