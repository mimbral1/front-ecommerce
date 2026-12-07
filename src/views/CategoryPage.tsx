'use client'

import { useMemo, useState } from 'react'
import { Link, useParams } from '@/nav'
import { getCategory } from '@/data/products'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import { findNavCategory } from '@/lib/categoryTree'
import { availabilityFor } from '@/utils/catalog'
import { useApp } from '@/context/AppContext'
import ProductCard from '@/components/ProductCard'
import { TILE_PAIRS } from '@/components/ProductImage'
import ProductTable from '@/components/ProductTable'
import PriceViewToggle from '@/components/PriceViewToggle'
import Icon, { subcatIconName, type IconName } from '@/components/Icon'
import { ProductGridSkeleton } from '@/components/Skeleton'
import { useBriefLoading } from '@/hooks/useBriefLoading'
import { useCategoryProducts } from '@/hooks/useBffCatalog'

type SortKey = 'relevancia' | 'precio-asc' | 'precio-desc' | 'vendidos' | 'rating' | 'disponibilidad'

/** Color estable derivado del nombre: cada subcategoría luce distinta. */
function subcatHue(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360
  return h
}

/** Categoría tal como la entrega el BFF en el servidor (catálogo, sólo activas). */
export interface InitialCategory {
  name: string
  slug: string
  subcategories: { name: string; slug: string }[]
  breadcrumbs: { label: string; url: string }[]
  total?: number
}

/** Vista unificada de la categoría: del catálogo (BFF) o de la maqueta. */
interface CategoryView {
  id: string
  name: string
  slug: string
  icon: IconName
  blurb?: string
  /** Subcategorías: con href (catálogo, se navega) o sólo nombre (maqueta, filtra). */
  subcats: { name: string; href?: string }[]
  /** Ruta desde la raíz (sin «Inicio»). */
  path: { label: string; url: string }[]
  total?: number
}

export default function CategoryPage({ initialProducts, initialCategory }: { initialProducts?: import('@/types').Product[]; initialCategory?: InitialCategory } = {}) {
  const { slug = '' } = useParams()
  const { mode } = useApp()
  const { roots } = useCategoryTree()
  const category = useMemo<CategoryView | null>(() => {
    const hit = findNavCategory(roots, slug)
    if (initialCategory) {
      return {
        id: hit?.node.id ?? initialCategory.slug,
        name: initialCategory.name,
        slug: initialCategory.slug,
        icon: hit?.path[0]?.icon ?? subcatIconName(initialCategory.name),
        subcats: initialCategory.subcategories.map((c) => ({ name: c.name, href: `/categoria/${c.slug}` })),
        path: initialCategory.breadcrumbs.filter((b) => b.url !== '/'),
        total: initialCategory.total,
      }
    }
    if (hit && hit.node.href.startsWith('/categoria/') && hit.node.slug === slug && !getCategory(slug)) {
      return {
        id: hit.node.id,
        name: hit.node.name,
        slug: hit.node.slug,
        icon: hit.path[0]?.icon ?? hit.node.icon,
        subcats: hit.node.children.map((c) => ({ name: c.name, href: c.href })),
        path: hit.path.map((n) => ({ label: n.name, url: n.href })),
      }
    }
    const mock = getCategory(slug)
    if (!mock) return null
    return {
      id: mock.id,
      name: mock.name,
      slug: mock.slug,
      icon: mock.icon as IconName,
      blurb: mock.blurb,
      subcats: (mock.subcats ?? []).map((name) => ({ name })),
      path: [{ label: mock.name, url: `/categoria/${mock.slug}` }],
    }
  }, [roots, slug, initialCategory])
  const [sort, setSort] = useState<SortKey>('relevancia')
  const [onlyOffers, setOnlyOffers] = useState(false)
  const [pickup, setPickup] = useState(false)
  const [delivery, setDelivery] = useState(false)
  const [brands, setBrands] = useState<string[]>([])
  const [subcat, setSubcat] = useState<string | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [view, setView] = useState<'grid' | 'list' | 'table'>('grid')
  const briefLoading = useBriefLoading([slug, sort, onlyOffers, pickup, delivery, brands.join(','), subcat ?? ''])

  // Productos del BFF (search-service por categoría) o mocks locales.
  const { data: all, loading: bffLoading } = useCategoryProducts(category?.id ?? '', slug, initialProducts)
  const loading = briefLoading || bffLoading
  const brandList = useMemo(() => Array.from(new Set(all.map((p) => p.brand))).sort(), [all])
  const subcatTiles = category?.subcats ?? []
  const filtersActive = onlyOffers || pickup || delivery || brands.length > 0 || subcat !== null
  const resultCount = !filtersActive && category?.total != null ? category.total : null

  const items = useMemo(() => {
    let list = all
    if (subcat) {
      const terms = subcat.toLowerCase().split(/\s+/).filter((t) => t.length > 2)
      list = list.filter((p) => {
        const hay = `${p.name} ${p.brand} ${Object.values(p.specs).join(' ')}`.toLowerCase()
        return terms.some((t) => hay.includes(t))
      })
      // Si el match es demasiado estrecho, no dejamos la grilla vacía.
      if (!list.length) list = all
    }
    if (onlyOffers) list = list.filter((p) => p.retailOffer)
    if (brands.length) list = list.filter((p) => brands.includes(p.brand))
    if (pickup) list = list.filter((p) => availabilityFor(p).pickupToday)
    if (delivery) list = list.filter((p) => availabilityFor(p).delivery)
    const price = (p: (typeof list)[number]) => p.retailOffer ?? p.retailPrice
    switch (sort) {
      case 'precio-asc': return [...list].sort((a, b) => price(a) - price(b))
      case 'precio-desc': return [...list].sort((a, b) => price(b) - price(a))
      case 'vendidos': return [...list].sort((a, b) => b.reviews - a.reviews)
      case 'rating': return [...list].sort((a, b) => b.rating - a.rating)
      case 'disponibilidad': return [...list].sort((a, b) => b.stock - a.stock)
      default: return list
    }
  }, [all, sort, onlyOffers, brands, pickup, delivery, subcat])

  const toggleBrand = (b: string) =>
    setBrands((prev) => (prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]))

  const clearFilters = () => { setOnlyOffers(false); setPickup(false); setDelivery(false); setBrands([]); setSubcat(null) }
  const activeCount = (onlyOffers ? 1 : 0) + (pickup ? 1 : 0) + (delivery ? 1 : 0) + brands.length + (subcat ? 1 : 0)

  if (!category) {
    return (
      <div className="container empty">
        <h1>Categoría no encontrada</h1>
        <Link to="/" className="btn btn--primary">Volver al inicio</Link>
      </div>
    )
  }

  const FiltersPanel = (
    <>
      <div className="filters__group">
        <h4>Disponibilidad</h4>
        <label className="filters__check"><input type="checkbox" checked={pickup} onChange={(e) => setPickup(e.target.checked)} /> Retiro hoy en tienda</label>
        <label className="filters__check"><input type="checkbox" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} /> Disponible para despacho</label>
        <label className="filters__check"><input type="checkbox" checked={onlyOffers} onChange={(e) => setOnlyOffers(e.target.checked)} /> Solo ofertas</label>
      </div>
      <div className="filters__group">
        <h4>Marca</h4>
        {brandList.map((b) => (
          <label className="filters__check" key={b}>
            <input type="checkbox" checked={brands.includes(b)} onChange={() => toggleBrand(b)} /> {b}
          </label>
        ))}
      </div>
      <div className="filters__group">
        <h4>Otras categorías</h4>
        <ul className="filters__cats">
          {roots.map((c) => (
            <li key={c.id}>
              <Link to={c.href} className={c.href === category.path[0]?.url ? 'is-active' : ''}>
                <Icon name={c.icon} /> {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  )

  const sortSelect = (
    <label className="toolbar__sort">
      <span className="toolbar__sort-lbl">Ordenar</span>
      <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Ordenar productos">
        <option value="relevancia">Relevancia</option>
        <option value="precio-asc">Menor precio</option>
        <option value="precio-desc">Mayor precio</option>
        <option value="vendidos">Más vendidos</option>
        <option value="rating">Mejor evaluados</option>
        <option value="disponibilidad">Disponibilidad</option>
      </select>
    </label>
  )

  return (
    <div className="container catpage">
      <nav className="breadcrumb breadcrumb--cat" aria-label="Ruta de navegación">
        <Link to="/">Inicio</Link>
        {category.path.slice(0, -1).map((b) => (
          <span key={b.url}> <span aria-hidden>/</span> <Link to={b.url}>{b.label}</Link></span>
        ))}
        {' '}<span aria-hidden>/</span> {subcat ? <><Link to={`/categoria/${category.slug}`}>{category.name}</Link> <span aria-hidden>/</span> <strong>{subcat}</strong></> : <strong>{category.name}</strong>}
      </nav>

      {subcatTiles.length ? (
        <section className="subrail" aria-label="Subcategorías destacadas">
          {subcatTiles.map(({ name, href }) => {
            const hue = subcatHue(name)
            const mediaStyle = {
              // Degradado de la paleta oficial (mismo criterio que los productos sin foto).
              ['--c1' as string]: TILE_PAIRS[hue % TILE_PAIRS.length][0],
              ['--c2' as string]: TILE_PAIRS[hue % TILE_PAIRS.length][1],
            }
            const inner = (
              <>
                <span className="subtile__media" style={mediaStyle}>
                  <Icon name={subcatIconName(name, category.icon)} />
                </span>
                <span>{name}</span>
              </>
            )
            return href ? (
              <Link key={name} to={href} className="subtile">{inner}</Link>
            ) : (
              <button key={name} className={`subtile ${subcat === name ? 'is-active' : ''}`} aria-pressed={subcat === name} onClick={() => setSubcat(subcat === name ? null : name)}>
                {inner}
              </button>
            )
          })}
          <button className={`subtile subtile--all ${!subcat ? 'is-active' : ''}`} aria-pressed={!subcat} onClick={() => setSubcat(null)}>
            <span className="subtile__media subtile__media--all"><Icon name={category.icon} /></span>
            <span>Ver todo</span>
          </button>
        </section>
      ) : null}

      <div className="cat-layout">
        <aside className="filters filters--desk">
          <div className="filters__summary">
            <span>{category.name}</span>
            <strong>{subcat ?? 'Todo el catálogo'}</strong>
            <small>{resultCount ?? items.length} resultados</small>
          </div>
          <div className="filters__top">
            <h3>Filtrar</h3>
            {activeCount > 0 && <button className="link-btn" onClick={clearFilters}>Limpiar</button>}
          </div>
          {FiltersPanel}
        </aside>

        <section className="cat-main">
          <header className="cathead">
            <div>
              <span className="cathead__eyebrow">{category.name}</span>
              <h1 className="cathead__title">{subcat ?? category.name}</h1>
            </div>
            {category.blurb && <p className="cathead__desc">{category.blurb}</p>}
          </header>

          <div className="toolbar">
            <div className="toolbar__left">
              <button className="toolbar__filter" onClick={() => setFiltersOpen(true)}>
                <Icon name="filter" /> Filtros{activeCount ? <span className="toolbar__count">{activeCount}</span> : null}
              </button>
              <span className="toolbar__results" aria-live="polite">{resultCount ?? items.length} {(resultCount ?? items.length) === 1 ? 'producto' : 'productos'}</span>
            </div>
            <div className="toolbar__right">
              {mode === 'b2b' && <PriceViewToggle className="toolbar__pv" />}
              {sortSelect}
              <div className="viewtoggle" role="group" aria-label="Tipo de vista">
                <button className={view === 'grid' ? 'is-active' : ''} onClick={() => setView('grid')} aria-label="Vista grilla" aria-pressed={view === 'grid'}><Icon name="grid" /></button>
                <button className={view === 'list' ? 'is-active' : ''} onClick={() => setView('list')} aria-label="Vista lista" aria-pressed={view === 'list'}><Icon name="list" /></button>
                {mode === 'b2b' && <button className={view === 'table' ? 'is-active' : ''} onClick={() => setView('table')} aria-label="Vista tabla" aria-pressed={view === 'table'}><Icon name="doc" /></button>}
              </div>
            </div>
          </div>

          {activeCount > 0 && (
            <div className="activechips">
              {subcat && <button className="afchip" onClick={() => setSubcat(null)}>{subcat} <Icon name="close" /></button>}
              {onlyOffers && <button className="afchip" onClick={() => setOnlyOffers(false)}>Ofertas <Icon name="close" /></button>}
              {pickup && <button className="afchip" onClick={() => setPickup(false)}>Retiro hoy <Icon name="close" /></button>}
              {delivery && <button className="afchip" onClick={() => setDelivery(false)}>Despacho <Icon name="close" /></button>}
              {brands.map((b) => (
                <button key={b} className="afchip" onClick={() => toggleBrand(b)}>{b} <Icon name="close" /></button>
              ))}
              <button className="activechips__clear" onClick={clearFilters}>Limpiar todo</button>
            </div>
          )}

          {loading ? (
            <ProductGridSkeleton count={Math.min(10, Math.max(5, all.length))} />
          ) : items.length ? (
            view === 'table' ? (
              <ProductTable products={items} />
            ) : (
              <div className={`grid ${view === 'list' ? 'grid--list' : ''}`}>
                {items.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            )
          ) : (
            <div className="empty empty--cat">
              <p>No hay productos con esos filtros.</p>
              <button className="btn btn--ghost" onClick={clearFilters}>Limpiar filtros</button>
            </div>
          )}
        </section>
      </div>

      {/* Drawer de filtros (mobile) */}
      {filtersOpen && (
        <div className="drawer-overlay" onClick={() => setFiltersOpen(false)}>
          <div className="drawer drawer--bottom" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Filtros">
            <div className="drawer__head">
              <h3>Filtrar</h3>
              <button className="drawer__close" onClick={() => setFiltersOpen(false)} aria-label="Cerrar"><Icon name="close" /></button>
            </div>
            <div className="drawer__body filters">{FiltersPanel}</div>
            <div className="drawer__foot">
              <button className="btn btn--ghost" onClick={clearFilters}>Limpiar</button>
              <button className="btn btn--primary" onClick={() => setFiltersOpen(false)}>Ver {items.length} productos</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
