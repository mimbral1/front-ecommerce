import type { ReactNode } from 'react'
import type { Product } from '@/types'
import type { BffHomeSection } from '@/api/types'
import { products as localProducts } from '@/data/products'
import { priceFor } from '@/utils/pricing'
import { useHomeProducts } from '@/hooks/useBffCatalog'
import { cmsProductSections, type HomeResult } from '@/hooks/useBffHome'
import { cleanSkus, useSkuProducts } from '@/hooks/useSkuProducts'
import ProductCard from '@/components/ProductCard'
import { ProductGridSkeleton } from '@/components/Skeleton'
import type { ProductShelfBlock } from '../../blocks'
import { CmsLink, actionClassName } from '../CmsLink'
import { useCmsPageData } from '../CmsPageContext'
import { useVisibility } from '../useVisibility'
import { useSectionMark, type SectionMark } from '../../editor/context'
import EditorGap from '../../editor/EditorGap'

/** Máximo de productos de una vitrina manual o de colección (contrato con el CMS). */
const MAX_OWN_PRODUCTS = 20

/** Productos de la fila/grilla según la fuente (mismas reglas que la home y Ofertas de hoy). */
function pickProducts(data: ProductShelfBlock, catalog: Product[]): Product[] {
  const { limit } = data
  if (data.source === 'offers') {
    if (data.layout === 'grid') {
      // Página de ofertas: con precio de oferta, de mayor a menor descuento. Si
      // la fuente activa no trae ninguna, el catálogo local (pantalla no vacía).
      const own = catalog.filter((p) => p.retailOffer)
      const list = (own.length ? own : localProducts.filter((p) => p.retailOffer)).sort(
        (a, b) => priceFor(b, 1, 'b2c').discount - priceFor(a, 1, 'b2c').discount,
      )
      return limit ? list.slice(0, limit) : list
    }
    return catalog.filter((p) => p.retailOffer).slice(0, limit ?? 6)
  }
  const n = limit ?? 8
  const featured = catalog.slice(0, n)
  if (data.source === 'best-sellers') {
    const best = catalog.filter((p) => p.tags?.includes('Más vendido'))
    return (best.length ? best.concat(featured) : featured).slice(0, n)
  }
  return featured
}

function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  )
}

/** Fila con su título y «Ver todo». */
function ShelfRow({ data, mark, children }: { data: ProductShelfBlock; mark: SectionMark; children: ReactNode }) {
  return (
    <section className="row" {...mark}>
      <div className="row__head">
        <h2 className="section-title">{data.title}</h2>
        {data.more && <CmsLink href={data.more.href} className="row__more">{data.more.label}</CmsLink>}
      </div>
      {children}
    </section>
  )
}

/**
 * Vitrina con sus propios productos (`source` manual o collection), en el orden
 * de `skus`. Si no hay ninguno que mostrar, el cliente no ve la vitrina: nunca
 * se rellena con otros productos.
 */
function OwnShelf({ data, home, mark }: { data: ProductShelfBlock; home?: HomeResult; mark: SectionMark }) {
  const isCollection = data.source === 'collection'
  const max = isCollection ? Math.min(data.limit || MAX_OWN_PRODUCTS, MAX_OWN_PRODUCTS) : MAX_OWN_PRODUCTS
  const skus = cleanSkus(data.skus, max)
  const { products, loading, failed } = useSkuProducts(skus, home)

  if (!products.length && !loading) {
    return (
      <EditorGap mark={mark}>
        {failed ? 'No se pudieron cargar los productos de la vitrina.'
          : skus.length ? 'Los productos elegidos no están en el catálogo de la tienda.'
          : isCollection ? 'Vitrina sin productos: elige una colección que tenga productos.'
          : 'Vitrina sin productos: elige los productos.'}
      </EditorGap>
    )
  }
  const grid = products.length ? <ProductGrid products={products} /> : <ProductGridSkeleton count={skus.length} />
  // En grilla no va el título: lo pone la cabecera de la página.
  if (data.layout === 'grid') return <div {...mark}>{grid}</div>
  return <ShelfRow data={data} mark={mark}>{grid}</ShelfRow>
}

function ShelfView({ data, catalog, live, cmsSections, mark }: {
  data: ProductShelfBlock
  catalog: Product[]
  live: boolean
  cmsSections: BffHomeSection[]
  mark: SectionMark
}) {
  const { visible } = useVisibility()

  // Respaldo de la portada: las vitrinas armadas en el CMS mandan sobre él.
  if (data.fallbackForCms && cmsSections.length > 0) return null

  if (data.source === 'cms') {
    return (
      <>
        {cmsSections.map((s) => (
          <section className="row" key={s.id} {...mark}>
            <div className="row__head">
              <h2 className="section-title">{s.title ?? data.title}</h2>
            </div>
            <div className="grid">
              {(s.products ?? []).slice(0, data.limit ?? 8).map((c) => {
                const p = catalog.find((x) => x.sku === c.sku)
                return p ? <ProductCard key={p.id} product={p} /> : null
              })}
            </div>
          </section>
        ))}
      </>
    )
  }

  const products = pickProducts(data, catalog)

  if (data.layout === 'grid') {
    const footnote = data.footnote && visible(data.footnote.visibility) ? data.footnote : undefined
    return (
      <>
        {products.length ? (
          <>
            {data.showCount && <p className="lead" {...mark}>{products.length} {data.countLabel}</p>}
            <div className="grid" {...mark}>
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </>
        ) : (
          <div className="empty" {...mark}>
            {data.emptyText && <p>{data.emptyText}</p>}
            {data.emptyAction && (
              <CmsLink href={data.emptyAction.href} className={actionClassName(data.emptyAction.style)}>
                {data.emptyAction.label}
              </CmsLink>
            )}
          </div>
        )}
        {footnote && (
          <p className="muted-note" {...mark}>{footnote.text.replace('{fuente}', live ? 'en línea' : 'referenciales')}</p>
        )}
      </>
    )
  }

  if (!products.length) return null
  return (
    <ShelfRow data={data} mark={mark}>
      <ProductGrid products={products} />
    </ShelfRow>
  )
}

/** En la portada: los productos que trajo la home del BFF (una sola llamada). */
function HomeShelf({ data, home, mark }: { data: ProductShelfBlock; home: HomeResult; mark: SectionMark }) {
  const cmsSections = home.live ? cmsProductSections(home.home) : []
  return <ShelfView data={data} catalog={home.products} live={home.live} cmsSections={cmsSections} mark={mark} />
}

/** Fuera de la portada (Ofertas): el catálogo de la home vía BFF, o el local. */
function CatalogShelf({ data, mark }: { data: ProductShelfBlock; mark: SectionMark }) {
  const { data: catalog, live } = useHomeProducts()
  return <ShelfView data={data} catalog={catalog} live={live} cmsSections={[]} mark={mark} />
}

/** Fila o grilla de productos (ofertas, destacados, más vendidos, vitrinas del CMS, elegidos a mano o de una colección). */
export default function ProductShelfSection({ data, sectionId }: { data: ProductShelfBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { home } = useCmsPageData()
  if (data.source === 'manual' || data.source === 'collection') return <OwnShelf data={data} home={home} mark={mark} />
  return home ? <HomeShelf data={data} home={home} mark={mark} /> : <CatalogShelf data={data} mark={mark} />
}
