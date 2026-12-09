import { useState, type ReactNode } from 'react'
import type { Product } from '@/types'
import type { BffFilter } from '@/api/types'
import type { ListingQuery, ListingResult } from '@/api/listing.api'
import { niceLabel } from '@/hooks/useListing'
import ProductCard from './ProductCard'
import Icon from './Icon'
import { ProductGridSkeleton } from './Skeleton'

/** Marcas visibles antes de «Ver más». */
const BRANDS_VISIBLE = 8

interface Props {
  /** Título (p. ej. «Resultados para “taladro”» o el nombre de la categoría). */
  title: ReactNode
  result?: ListingResult
  loading: boolean
  error?: boolean
  onRetry?: () => void
  query: ListingQuery
  onQuery: (patch: Partial<ListingQuery>) => void
  onClear: () => void
  /** Secciones extra de la columna (categorías), antes de las facetas. */
  sidebarTop?: ReactNode
  /** Controles extra a la derecha de «Ordenar por» (vista, precio empresa). */
  toolbarExtra?: ReactNode
  /** Cómo pintar los productos (por omisión, grilla de tarjetas). */
  renderItems?: (products: Product[]) => ReactNode
  /** Lo que se muestra si no hay resultados sin filtros. */
  empty?: ReactNode
}

/** Sección plegable de la columna de filtros (estilo Walmart). */
export function FacetSection({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={`facet ${open ? 'is-open' : ''}`}>
      <button className="facet__head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span>{title}</span>
        <Icon name="chevron" className="facet__chev" />
      </button>
      {open && <div className="facet__body">{children}</div>}
    </section>
  )
}

function BrandFacet({ filter, selected, onPick }: { filter: BffFilter; selected?: string; onPick: (v?: string) => void }) {
  const [all, setAll] = useState(false)
  const opts = filter.options
  const shown = all ? opts : opts.slice(0, BRANDS_VISIBLE)
  return (
    <FacetSection title="Marca">
      <ul className="facet__list">
        {shown.map((o) => {
          const on = selected?.toLowerCase() === o.value.toLowerCase()
          return (
            <li key={o.value}>
              <label className="facet__check">
                <input type="checkbox" checked={on} onChange={() => onPick(on ? undefined : o.value)} />
                <span>{niceLabel(o.label)}</span>
                <em>({o.count})</em>
              </label>
            </li>
          )
        })}
      </ul>
      {opts.length > BRANDS_VISIBLE && (
        <button className="facet__more" onClick={() => setAll((v) => !v)}>
          {all ? 'Ver menos' : `Ver más (${opts.length - BRANDS_VISIBLE})`}
        </button>
      )}
    </FacetSection>
  )
}

function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null
  // 1 … p-1 p p+1 … N
  const nums: (number | '…')[] = []
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i)
    else if (nums[nums.length - 1] !== '…') nums.push('…')
  }
  return (
    <nav className="pager" aria-label="Páginas de resultados">
      <button className="pager__btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Página anterior">
        <Icon name="chevron" className="ic--flip" />
      </button>
      {nums.map((n, i) =>
        n === '…' ? <span key={`e${i}`} className="pager__gap">…</span> : (
          <button key={n} className={`pager__num ${n === page ? 'is-active' : ''}`} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>
        ),
      )}
      <button className="pager__btn" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Página siguiente">
        <Icon name="chevron" />
      </button>
    </nav>
  )
}

/**
 * Listado estilo Walmart: columna de filtros a la izquierda (facetas del
 * servidor sobre los resultados), título con total y «Ordenar por» arriba,
 * grilla y paginado. En móvil los filtros se abren con el botón «Filtros».
 */
export default function ListingView({ title, result, loading, error, onRetry, query, onQuery, onClear, sidebarTop, toolbarExtra, renderItems, empty }: Props) {
  const [drawer, setDrawer] = useState(false)
  const brandFacet = result?.filters.find((f) => f.code === 'brand' && f.options.length > 0)
  const total = result?.total ?? 0
  const page = query.page ?? 1
  const pages = result ? Math.ceil(result.total / (result.pageSize || 20)) : 0
  const sorts = result?.sortOptions ?? []
  const activeBrand = query.brand
  const hasFilters = !!activeBrand

  const goPage = (p: number) => {
    onQuery({ page: p })
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const sidebar = (
    <>
      {sidebarTop}
      {brandFacet && <BrandFacet filter={brandFacet} selected={activeBrand} onPick={(v) => onQuery({ brand: v })} />}
    </>
  )

  const items = result?.products ?? []

  return (
    <div className="listing">
      <aside className="listing__side" aria-label="Filtros">{sidebar}</aside>

      <section className="listing__main">
        <header className="listing__head">
          <h1 className="listing__title">
            {title} {result && <span className="listing__total">({total.toLocaleString('es-CL')})</span>}
          </h1>
          <div className="listing__tools">
            <button className="listing__filters-btn" onClick={() => setDrawer(true)}>
              <Icon name="filter" /> Filtros{hasFilters ? <span className="toolbar__count">1</span> : null}
            </button>
            {toolbarExtra}
            {sorts.length > 1 && (
              <label className="listing__sort">
                <span>Ordenar por</span>
                <select value={query.sort ?? 'relevance'} onChange={(e) => onQuery({ sort: e.target.value })} aria-label="Ordenar por">
                  {sorts.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </label>
            )}
          </div>
        </header>

        {hasFilters && (
          <div className="activechips">
            {activeBrand && (
              <button className="afchip" onClick={() => onQuery({ brand: undefined })}>
                Marca: {niceLabel(activeBrand)} <Icon name="close" />
              </button>
            )}
            <button className="activechips__clear" onClick={onClear}>Limpiar todo</button>
          </div>
        )}

        {loading && !result ? (
          <ProductGridSkeleton count={8} />
        ) : error ? (
          <div className="empty empty--cat">
            <p>No pudimos cargar los productos.</p>
            {onRetry && <button className="btn btn--ghost" onClick={onRetry}>Reintentar</button>}
          </div>
        ) : items.length ? (
          <div className={loading ? 'listing__items is-loading' : 'listing__items'} aria-busy={loading}>
            {renderItems ? renderItems(items) : (
              <div className="grid listing__grid">
                {items.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            )}
            <Pager page={page} pages={pages} onPage={goPage} />
          </div>
        ) : hasFilters ? (
          <div className="empty empty--cat">
            <p>No hay productos con esos filtros.</p>
            <button className="btn btn--ghost" onClick={onClear}>Limpiar filtros</button>
          </div>
        ) : (
          empty ?? <div className="empty empty--cat"><p>No hay productos.</p></div>
        )}
      </section>

      {drawer && (
        <div className="drawer-overlay" onClick={() => setDrawer(false)}>
          <div className="drawer drawer--bottom" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Filtros">
            <div className="drawer__head">
              <h3>Filtros</h3>
              <button className="drawer__close" onClick={() => setDrawer(false)} aria-label="Cerrar"><Icon name="close" /></button>
            </div>
            <div className="drawer__body listing__drawer">{sidebar}</div>
            <div className="drawer__foot">
              <button className="btn btn--ghost" onClick={onClear}>Limpiar</button>
              <button className="btn btn--primary" onClick={() => setDrawer(false)}>Ver {total.toLocaleString('es-CL')} productos</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
