import { Link } from '@/nav'
import type { Product } from '@/types'
import { useApp } from '@/context/AppContext'
import PriceTag from '@/components/PriceTag'
import ProductImage from '@/components/ProductImage'
import { cleanSkus, useSkuProducts } from '@/hooks/useSkuProducts'
import { badgesFor, keySpec } from '@/utils/catalog'
import { priceFor } from '@/utils/pricing'
import type { ProductHighlightBlock } from '../../blocks'
import { useSectionMark } from '../../editor/context'
import EditorGap from '../../editor/EditorGap'
import { useCmsPageData } from '../CmsPageContext'

function HighlightCard({ product, ctaLabel }: { product: Product; ctaLabel: string }) {
  const { mode, customer } = useApp()
  const to = `/producto/${product.id}`
  const badges = badgesFor(product, { mode }).filter((b) => b.kind !== 'offer')
  const discount = mode === 'b2c' && product.retailOffer && !product.priceUnavailable
    ? Math.round(priceFor(product, 1, mode, customer).discount * 100)
    : 0
  const spec = keySpec(product)
  return (
    <article className="card prodhl">
      <div className="card__media prodhl__media">
        <Link to={to} className="card__media-link" aria-label={product.name}>
          <ProductImage product={product} hoverSrc={product.hoverImageUrl} className="card__img" />
        </Link>
        {discount > 0 && (
          <span className="card__dcto" aria-label={`${discount}% de descuento`}>
            <small>Dcto</small>{discount}%
          </span>
        )}
      </div>
      <div className="prodhl__body">
        {badges.length > 0 && (
          <div className="prodhl__badges">
            {badges.map((b) => <span key={b.label} className={`tag tag--${b.kind}`}>{b.label}</span>)}
          </div>
        )}
        {product.brand && <span className="card__brand">{product.brand}</span>}
        <Link to={to} className="prodhl__name">{product.name}</Link>
        {spec && <span className="card__attr">{spec}</span>}
        {product.description && <p className="prodhl__desc">{product.description}</p>}
        <PriceTag product={product} qty={1} compact />
        {product.unit && product.unit !== 'un' && <span className="card__unit">Precio por {product.unit}</span>}
        {product.stock <= 0 && !product.priceUnavailable && <span className="card__nostock">Sin stock</span>}
        <Link to={to} className="btn btn--primary prodhl__cta">{ctaLabel}</Link>
      </div>
    </article>
  )
}

/** Un producto en grande, con su precio y el botón que lleva a la ficha. */
export default function ProductHighlightSection({ data, sectionId }: { data: ProductHighlightBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { home } = useCmsPageData()
  const skus = cleanSkus(data.skus, 1)
  const { products, loading, failed } = useSkuProducts(skus, home)
  const product = products[0]

  if (!product) {
    return (
      <EditorGap mark={mark}>
        {!skus.length ? 'Producto destacado: elige un producto.'
          : loading ? 'Cargando el producto…'
          : failed ? 'No se pudo cargar el producto.'
          : `El producto ${skus[0]} no está en el catálogo de la tienda.`}
      </EditorGap>
    )
  }
  return (
    <section className="row" {...mark}>
      {data.title && (
        <div className="row__head">
          <h2 className="section-title">{data.title}</h2>
        </div>
      )}
      <HighlightCard product={product} ctaLabel={data.ctaLabel || 'Ver producto'} />
    </section>
  )
}
