'use client'

import { useMemo, useState } from 'react'
import { Link, useParams } from '@/nav'
import { getCategory, productsByCategory } from '@/data/products'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import { findNavCategory } from '@/lib/categoryTree'
import { useApp } from '@/context/AppContext'
import ProductCard from '@/components/ProductCard'
import { TILE_PAIRS } from '@/components/ProductImage'
import ProductTable from '@/components/ProductTable'
import PriceViewToggle from '@/components/PriceViewToggle'
import ListingView, { FacetSection } from '@/components/ListingView'
import Icon, { subcatIconName, type IconName } from '@/components/Icon'
import { fetchCategoryListing, type ListingResult } from '@/api/listing.api'
import { localListing, useListing, useListingQuery } from '@/hooks/useListing'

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

export default function CategoryPage({ initialListing, initialCategory }: { initialListing?: ListingResult; initialCategory?: InitialCategory } = {}) {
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
  const [view, setView] = useState<'grid' | 'list' | 'table'>('grid')
  const [query, setQuery, clear] = useListingQuery()

  // Productos, marcas (sólo de esta categoría), orden y paginado: del servidor.
  const { data: result, loading, error, retry } = useListing(
    `cat:${slug}`,
    query,
    (lq) => fetchCategoryListing(slug, lq),
    {
      initial: initialListing,
      enabled: !!category,
      // Categorías de la maqueta (sin BFF o que el catálogo no tiene): datos de ejemplo.
      fallback: (lq) => localListing(productsByCategory(category?.id ?? ''), lq),
      fallbackOnError: true,
    },
  )
  const subcatTiles = category?.subcats ?? []

  // Columna «Categorías»: las subcategorías; si es la última del árbol, sus hermanas.
  const sideCats = useMemo(() => {
    if (subcatTiles.some((c) => c.href)) return { items: subcatTiles.filter((c) => c.href) as { name: string; href: string }[], current: '' }
    const hit = findNavCategory(roots, slug)
    const parent = hit && hit.path.length > 1 ? hit.path[hit.path.length - 2] : null
    return parent
      ? { items: parent.children.map((c) => ({ name: c.name, href: c.href })), current: hit!.node.href }
      : { items: [], current: '' }
  }, [subcatTiles, roots, slug])

  if (!category) {
    return (
      <div className="container empty">
        <h1>Categoría no encontrada</h1>
        <Link to="/" className="btn btn--primary">Volver al inicio</Link>
      </div>
    )
  }

  const catsSection = sideCats.items.length > 0 && (
    <FacetSection title="Categorías">
      <ul className="facet__list facet__links">
        {sideCats.items.map((c) => (
          <li key={c.href}>
            <Link to={c.href} className={c.href === sideCats.current ? 'is-active' : ''}>{c.name}</Link>
          </li>
        ))}
      </ul>
    </FacetSection>
  )

  const toolbarExtra = (
    <>
      {mode === 'b2b' && <PriceViewToggle className="toolbar__pv" />}
      <div className="viewtoggle" role="group" aria-label="Tipo de vista">
        <button className={view === 'grid' ? 'is-active' : ''} onClick={() => setView('grid')} aria-label="Vista grilla" aria-pressed={view === 'grid'}><Icon name="grid" /></button>
        <button className={view === 'list' ? 'is-active' : ''} onClick={() => setView('list')} aria-label="Vista lista" aria-pressed={view === 'list'}><Icon name="list" /></button>
        {mode === 'b2b' && <button className={view === 'table' ? 'is-active' : ''} onClick={() => setView('table')} aria-label="Vista tabla" aria-pressed={view === 'table'}><Icon name="doc" /></button>}
      </div>
    </>
  )

  return (
    <div className="container catpage">
      <nav className="breadcrumb breadcrumb--cat" aria-label="Ruta de navegación">
        <Link to="/">Inicio</Link>
        {category.path.slice(0, -1).map((b) => (
          <span key={b.url}> <span aria-hidden>/</span> <Link to={b.url}>{b.label}</Link></span>
        ))}
        {' '}<span aria-hidden>/</span> <strong>{category.name}</strong>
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
            // Subcategorías de la maqueta (sin ruta propia): se buscan por nombre.
            return <Link key={name} to={href ?? `/buscar?q=${encodeURIComponent(name)}`} className="subtile">{inner}</Link>
          })}
        </section>
      ) : null}

      <ListingView
        title={category.name}
        result={result}
        loading={loading}
        error={error}
        onRetry={retry}
        query={query}
        onQuery={setQuery}
        onClear={clear}
        sidebarTop={catsSection}
        toolbarExtra={toolbarExtra}
        renderItems={(items) =>
          view === 'table' ? <ProductTable products={items} /> : (
            <div className={`grid listing__grid ${view === 'list' ? 'grid--list' : ''}`}>
              {items.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )
        }
      />
    </div>
  )
}
