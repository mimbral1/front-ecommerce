'use client'

import { useMemo } from 'react'
import { Link, useSearchParams } from '@/nav'
import ProductCard from '@/components/ProductCard'
import Icon from '@/components/Icon'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import { matchNavCategories } from '@/lib/categoryTree'
import { ProductGridSkeleton } from '@/components/Skeleton'
import { useBriefLoading } from '@/hooks/useBriefLoading'
import { useSearchProducts } from '@/hooks/useBffCatalog'

export default function SearchPage() {
  const [params] = useSearchParams()
  const q = (params.get('q') ?? '').toLowerCase().trim()
  const briefLoading = useBriefLoading([q])

  // Búsqueda server-side (search-service via BFF) o filtro local sin BFF.
  const { data: results, loading: bffLoading } = useSearchProducts(q)
  const loading = briefLoading || bffLoading

  // Categorías relacionadas (por coincidencia en sus productos) para el estado vacío.
  // Categorías del catálogo cuyo nombre coincide con lo buscado; si ninguna, las principales.
  const { roots } = useCategoryTree()
  const related = useMemo(() => {
    const rel = q ? matchNavCategories(roots, q, 6) : []
    return rel.length ? rel : roots.slice(0, 6)
  }, [q, roots])

  return (
    <div className="container">
      <nav className="breadcrumb"><Link to="/">Inicio</Link> <span>/</span> <span>Búsqueda</span></nav>
      <h1 className="page-title">{q ? `Resultados para “${q}”` : 'Buscar'}</h1>
      {q && !loading && results.length > 0 && <p className="lead">{results.length} productos encontrados</p>}

      {loading && q ? (
        <ProductGridSkeleton />
      ) : results.length ? (
        <div className="grid">
          {results.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : !q ? (
        <div className="noresults">
          <h2>¿Qué estás buscando?</h2>
          <p>Escribe el nombre de un producto, una marca o un código. O explora por categoría:</p>
          <div className="noresults__cats">
            {related.map((c) => (
              <Link key={c.id} to={c.href} className="noresults__cat">
                <Icon name={c.icon} /> {c.name}
              </Link>
            ))}
          </div>
        </div>
      ) : (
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
              <Link key={c.id} to={c.href} className="noresults__cat">
                <Icon name={c.icon} /> {c.name}
              </Link>
            ))}
          </div>
          <div className="noresults__actions">
            <Link to="/cotizacion" className="btn btn--ghost">Solicitar cotización</Link>
            <Link to="/ayuda" className="btn btn--ghost">Contactar a ventas</Link>
            <Link to="/" className="btn btn--primary">Ver catálogo</Link>
          </div>
        </div>
      )}
    </div>
  )
}
