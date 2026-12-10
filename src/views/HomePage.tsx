'use client'

import { Link } from '@/nav'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import { rootHrefByIcon } from '@/lib/categoryTree'
import { cmsProductSections, cmsSlides, cmsStripBanners, useBffHome } from '@/hooks/useBffHome'
import { useApp } from '@/context/AppContext'
import ProductCard from '@/components/ProductCard'
import B2BDashboard from '@/components/B2BDashboard'
import HeroCarousel, { type Slide } from '@/components/HeroCarousel'
import Icon, { type IconName } from '@/components/Icon'

const b2bSlides: Slide[] = [
  { id: 'b1', bg: 'linear-gradient(120deg,#244c27,#45914b)', eyebrow: 'Mimbral Empresas', title: 'Precios mayoristas para tu obra o negocio', ctaLabel: 'Ir al Portal Empresas', ctaTo: '/empresas' },
  { id: 'b2', bg: 'linear-gradient(120deg,#16253f,#284270)', eyebrow: 'Compra ahora, paga después', title: 'Línea de crédito para tu empresa', ctaLabel: 'Solicitar crédito', ctaTo: '/empresas/credito' },
]

const perks: { icon: IconName; title: string; text: string }[] = [
  { icon: 'percent', title: 'Descuentos por volumen', text: 'Mejor precio mientras más unidades compras.' },
  { icon: 'wallet', title: 'Línea de crédito', text: 'Compra ahora y paga a 30, 60 o 90 días.' },
  { icon: 'doc', title: 'Cotizaciones', text: 'Genera cotizaciones formales en segundos.' },
  { icon: 'truck', title: 'Despacho a faena', text: 'Entrega programada en obra a todo Chile.' },
]

const brands: { name: string; category: string; color: string }[] = [
  { name: 'Bauker', category: 'Herramientas', color: '#b82222' },
  { name: 'Toolmax', category: 'Herramientas', color: '#213663' },
  { name: 'Colormax', category: 'Pinturas', color: '#e0a229' },
  { name: 'Lumen', category: 'Iluminación', color: '#4874a6' },
  { name: 'Andescem', category: 'Construcción', color: '#244c27' },
  { name: 'Hidroflex', category: 'Gasfitería', color: '#5f92de' },
  { name: 'AgroVida', category: 'Jardín', color: '#397c40' },
  { name: 'Maderba', category: 'Maderas', color: '#c04f00' },
]

const quickTasks: Record<'b2c' | 'b2b', { title: string; text: string; to: string; icon: IconName }[]> = {
  b2c: [
    { title: 'Buscar ofertas cercanas', text: 'Filtra productos con retiro o despacho rápido.', to: '/ofertas', icon: 'percent' },
    { title: 'Seguir mi pedido', text: 'Revisa el estado sin llamar a soporte.', to: '/seguimiento', icon: 'truck' },
    { title: 'Guardar favoritos', text: 'Arma tu lista antes de comprar.', to: '/favoritos', icon: 'heart' },
  ],
  b2b: [
    { title: 'Cotizar una obra', text: 'Crea una cotización formal para aprobar.', to: '/cotizacion', icon: 'doc' },
    { title: 'Recomprar frecuentes', text: 'Agrega listas completas al carro en segundos.', to: '/listas', icon: 'list' },
    { title: 'Revisar crédito', text: 'Consulta cupo, facturas y condiciones.', to: '/empresas/credito', icon: 'wallet' },
  ],
}

/** Proyectos de la portada: el enlace sale de la categoría principal de su ícono. */
const projects: { label: string; icon: IconName }[] = [
  { label: 'Quiero pintar', icon: 'pinturas' },
  { label: 'Renovar mi baño', icon: 'bano' },
  { label: 'Equipar mi taller', icon: 'herramientas' },
  { label: 'Materiales de construcción', icon: 'construccion' },
  { label: 'Preparar el jardín', icon: 'jardin' },
  { label: 'Climatizar mi hogar', icon: 'electrohogar' },
]

export default function HomePage({ initialHome }: { initialHome?: import('@/api/types').BffHome | null } = {}) {
  const { mode, customer } = useApp()
  // Categorías del catálogo (sólo activas, vía BFF); lista local si no hay BFF.
  const { roots: categoryRoots } = useCategoryTree()
  // Home completa desde el BFF (contenido CMS + productos) cuando está
  // configurado; maqueta local si no. Una sola llamada a GET /home.
  const { home, products: catalog, live } = useBffHome(initialHome)
  const offers = catalog.filter((p) => p.retailOffer).slice(0, 6)
  const bestSellers = catalog.filter((p) => p.tags?.includes('Más vendido'))
  const featured = catalog.slice(0, 8)

  // Contenido publicado por marketing en el CMS. Si existe, manda sobre la
  // maqueta (hero, carruseles y banners); si no, la home local queda intacta.
  const heroSlides = live ? cmsSlides(home) : []
  const productSections = live ? cmsProductSections(home) : []
  const stripBanners = live ? cmsStripBanners(home) : []

  // Cliente B2B: en vez de una home de tienda, ve su panel de empresa primero.
  if (mode === 'b2b' && customer) {
    const b2bHighlights = (bestSellers.length ? bestSellers.concat(featured) : featured).slice(0, 8)
    return (
      <div className="home home--b2b">
        <B2BDashboard customer={customer} />

        <section className="catgrid">
          <div className="row__head"><h2 className="section-title">Comprar por categoría</h2></div>
          <div className="catgrid__items">
            {categoryRoots.map((c) => (
              <Link key={c.id} to={c.href} className="catgrid__item">
                <span className="catgrid__icon"><Icon name={c.icon} /></span>
                <span>{c.name}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="row">
          <div className="row__head">
            <h2 className="section-title">Más pedidos por empresas</h2>
            <Link to="/ofertas" className="row__more">Ver ofertas →</Link>
          </div>
          <div className="grid">
            {b2bHighlights.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="home">
      {/* Hero: banners publicados en el CMS (imágenes en Cloudinary). Personas
          no tiene banners en el código: sin banners publicados no hay hero. */}
      {heroSlides.length ? (
        <HeroCarousel slides={heroSlides} />
      ) : mode === 'b2b' ? (
        <HeroCarousel slides={b2bSlides} />
      ) : null}

      <section className="quickstart" aria-labelledby="quickstart-title">
        <div className="row__head">
          <div>
            <h2 className="section-title" id="quickstart-title">¿Qué necesitas hacer hoy?</h2>
            <p className="section-subtitle">Accesos rápidos pensados para {mode === 'b2b' ? 'compras de empresa' : 'compras de hogar'}.</p>
          </div>
        </div>
        <div className="quickstart__grid">
          {quickTasks[mode].map((task) => (
            <Link key={task.title} to={task.to} className="quickstart__card">
              <span className="quickstart__icon"><Icon name={task.icon} /></span>
              <span className="quickstart__copy">
                <strong>{task.title}</strong>
                <span>{task.text}</span>
              </span>
              <Icon name="chevron" className="quickstart__chev" />
            </Link>
          ))}
        </div>
      </section>

      <section className="catgrid">
        <div className="row__head">
          <h2 className="section-title">Explora por categoría</h2>
        </div>
        <div className="catgrid__items">
          {categoryRoots.map((c) => (
            <Link key={c.id} to={c.href} className="catgrid__item">
              <span className="catgrid__icon"><Icon name={c.icon} /></span>
              <span>{c.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="projects">
        <div className="row__head"><h2 className="section-title">Compra por proyecto</h2></div>
        <div className="projects__grid">
          {projects.map((p) => (
            <Link key={p.label} to={rootHrefByIcon(categoryRoots, p.icon)} className="projcard">
              <span className="projcard__icon"><Icon name={p.icon} /></span>
              <span className="projcard__label">{p.label}</span>
              <Icon name="chevron" className="projcard__chev" />
            </Link>
          ))}
        </div>
      </section>

      {mode === 'b2c' && (
        <section className="banners">
          <Link to={rootHrefByIcon(categoryRoots, 'herramientas')} className="banner banner--tools">
            <div>
              <span className="banner__kick">Maestros y DIY</span>
              <h3>Herramientas eléctricas</h3>
              <span className="banner__link">Ver herramientas →</span>
            </div>
          </Link>
          <Link to="/empresas" className="banner banner--b2b">
            <div>
              <span className="banner__kick">¿Compras al por mayor?</span>
              <h3>Precios para empresas</h3>
              <span className="banner__link">Conocer beneficios →</span>
            </div>
          </Link>
        </section>
      )}

      {mode === 'b2b' && (
        <section className="b2bperks">
          {perks.map((p) => (
            <div className="b2bperks__item" key={p.title}>
              <span className="b2bperks__icon"><Icon name={p.icon} /></span>
              <strong>{p.title}</strong>
              <span>{p.text}</span>
            </div>
          ))}
        </section>
      )}

      {/* Franja de banners publicados en el CMS (placements no-hero). */}
      {stripBanners.length > 0 && (
        <section className="cmsbanners" aria-label="Promociones">
          {stripBanners.map((b) => (
            <Link key={b.id} to={b.targetUrl?.startsWith('/') ? b.targetUrl : '/ofertas'}>
              <img src={(b.desktopImageUrl ?? b.mobileImageUrl)!} alt={b.altText ?? b.name} loading="lazy" />
            </Link>
          ))}
        </section>
      )}

      {/* Carruseles armados por marketing en el CMS: cuando existen, mandan
          sobre las filas genéricas de la maqueta. */}
      {productSections.length > 0 ? (
        productSections.map((s) => (
          <section className="row" key={s.id}>
            <div className="row__head">
              <h2 className="section-title">{s.title ?? 'Destacados'}</h2>
            </div>
            <div className="grid">
              {(s.products ?? []).slice(0, 8).map((c) => {
                const p = catalog.find((x) => x.sku === c.sku)
                return p ? <ProductCard key={p.id} product={p} /> : null
              })}
            </div>
          </section>
        ))
      ) : (
        <>
          {offers.length > 0 && (
            <section className="row">
              <div className="row__head">
                <h2 className="section-title">Ofertas</h2>
                <Link to="/ofertas" className="row__more">Ver todas →</Link>
              </div>
              <div className="grid">
                {offers.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </section>
          )}

          <section className="row">
            <div className="row__head">
              <h2 className="section-title">
                {mode === 'b2b' ? 'Más pedidos por empresas' : 'Destacados'}
              </h2>
            </div>
            <div className="grid">
              {(mode === 'b2b' && bestSellers.length ? bestSellers.concat(featured) : featured)
                .slice(0, 8)
                .map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
            </div>
          </section>
        </>
      )}

      <section className="brandstrip">
        <div className="row__head">
          <span className="brandstrip__label">Marcas que trabajamos</span>
          <Link to="/categorias" className="row__more">Ver todas las marcas →</Link>
        </div>
        <div className="brandgrid">
          {brands.map((b) => (
            <Link key={b.name} to="/categorias" className="brandcard">
              <span className="brandcard__logo" style={{ background: b.color }}>{b.name[0]}</span>
              <span className="brandcard__body">
                <strong>{b.name}</strong>
                <span>{b.category}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
