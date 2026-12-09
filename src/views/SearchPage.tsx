'use client'

import { useMemo } from 'react'
import { Link, useSearchParams } from '@/nav'
import Icon from '@/components/Icon'
import ListingView, { FacetSection } from '@/components/ListingView'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import { flattenNavCategories, matchNavCategories } from '@/lib/categoryTree'
import { fetchSearchListing } from '@/api/listing.api'
import { localListing, normalizeName, useListing, useListingQuery } from '@/hooks/useListing'
import { products as mockProducts } from '@/data/products'

/** Categorías visibles en la columna antes de «Ver más». */
const CATS_VISIBLE = 8

export default function SearchPage() {
  const [params] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  const [query, setQuery, clear] = useListingQuery()

  // Resultados, facetas, orden y paginado: todo del servidor (search-service).
  const { data: result, loading, error, retry } = useListing(
    `search:${q.toLowerCase()}`,
    query,
    (lq) => fetchSearchListing(q, lq),
    {
      enabled: !!q,
      // Sin BFF: búsqueda sobre los productos de ejemplo.
      fallback: (lq) =>
        localListing(
          mockProducts.filter((p) => `${p.name} ${p.brand} ${p.sku}`.toLowerCase().includes(q.toLowerCase())),
          lq,
        ),
    },
  )

  const { roots } = useCategoryTree()
  const flat = useMemo(() => flattenNavCategories(roots), [roots])

  // Faceta «categoría» del servidor (sobre los resultados) → enlaces a la
  // categoría del menú con ese nombre. Las que no calzan con el menú no se muestran.
  const catLinks = useMemo(() => {
    const facet = result?.filters.find((f) => f.code === 'category')
    if (!facet) return []
    const byName = new Map(flat.map((c) => [normalizeName(c.name), c]))
    return facet.options
      .map((o) => ({ opt: o, node: byName.get(normalizeName(o.label)) }))
      .filter((x): x is { opt: typeof x.opt; node: NonNullable<typeof x.node> } => !!x.node)
  }, [result, flat])

  const related = useMemo(() => {
    const rel = q ? matchNavCategories(roots, q, 6) : []
    return rel.length ? rel : roots.slice(0, 6)
  }, [q, roots])

  const catsSection = catLinks.length > 0 && (
    <FacetSection title="Categoría">
      <ul className="facet__list facet__links">
        {catLinks.slice(0, CATS_VISIBLE).map(({ opt, node }) => (
          <li key={node.id}>
            <Link to={node.href}>{node.name} <em>({opt.count})</em></Link>
          </li>
        ))}
      </ul>
    </FacetSection>
  )

  if (!q) {
    return (
      <div className="container">
        <nav className="breadcrumb"><Link to="/">Inicio</Link> <span>/</span> <span>Búsqueda</span></nav>
        <div className="noresults">
          <h2>¿Qué estás buscando?</h2>
          <p>Escribe el nombre de un producto, una marca o un código. O explora por categoría:</p>
          <div className="noresults__cats">
            {related.map((c) => (
              <Link key={c.id} to={c.href} className="noresults__cat"><Icon name={c.icon} /> {c.name}</Link>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <nav className="breadcrumb"><Link to="/">Inicio</Link> <span>/</span> <span>Búsqueda</span></nav>
      <ListingView
        title={<>Resultados para “{q}”</>}
        result={result}
        loading={loading}
        error={error}
        onRetry={retry}
        query={query}
        onQuery={setQuery}
        onClear={clear}
        sidebarTop={catsSection}
        empty={
          <div className="noresults">
            <h2>No encontramos productos para “{q}”.</h2>
            <p>Te sugerimos:</p>
            <ul className="noresults__tips">
              <li>Revisa la ortografía o usa términos más generales (ej. “pintura” en vez de la marca).</li>
              <li>Busca por categoría más abajo.</li>
              <li>Si necesitas algo específico para tu empresa, solicítalo por cotización.</li>
            </ul>
            <div className="noresults__cats">
              {related.map((c) => (
                <Link key={c.id} to={c.href} className="noresults__cat"><Icon name={c.icon} /> {c.name}</Link>
              ))}
            </div>
            <div className="noresults__actions">
              <Link to="/cotizacion" className="btn btn--ghost">Solicitar cotización</Link>
              <Link to="/ayuda" className="btn btn--ghost">Contactar a ventas</Link>
              <Link to="/" className="btn btn--primary">Ver catálogo</Link>
            </div>
          </div>
        }
      />
    </div>
  )
}
