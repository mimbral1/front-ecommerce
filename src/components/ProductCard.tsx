import { Link, useNavigate } from '@/nav'
import type { Product } from '@/types'
import { useApp } from '@/context/AppContext'
import { useCart } from '@/context/CartContext'
import { useWishlist } from '@/context/WishlistContext'
import PriceTag from './PriceTag'
import ProductImage from './ProductImage'
import Rating from './Rating'
import Icon from './Icon'
import { badgesFor, keySpec } from '@/utils/catalog'
import { priceFor } from '@/utils/pricing'
import { getVariants } from '@/utils/variants'

/**
 * Tarjeta de producto compacta (grillas y carruseles): foto cuadrada que al
 * pasar el cursor muestra la segunda foto, el % de descuento en un círculo sobre
 * la foto, y abajo marca, nombre, precio con el normal tachado al lado, la
 * promoción en una línea, y «Agregar» con favoritos a su lado.
 */
export default function ProductCard({ product }: { product: Product }) {
  const { mode, customer } = useApp()
  const { add, setQty, lines } = useCart()
  const wishlist = useWishlist()
  const navigate = useNavigate()
  const faved = wishlist.has(product.id)
  const inCart = lines.find((l) => l.productId === product.id)?.qty ?? 0

  // «Oferta» ya lo dice el círculo de descuento: no se repite como etiqueta.
  const badges = badgesFor(product, { mode }).filter((b) => b.kind !== 'offer')
  const hasVariants = getVariants(product).length > 0
  const discount = mode === 'b2c' && product.retailOffer && !product.priceUnavailable
    ? Math.round(priceFor(product, 1, mode, customer).discount * 100)
    : 0
  const sinStock = product.stock <= 0
  const spec = keySpec(product)

  return (
    <article className="card">
      <div className="card__media">
        <Link to={`/producto/${product.id}`} className="card__media-link" aria-label={product.name}>
          <ProductImage product={product} hoverSrc={product.hoverImageUrl} className="card__img" />
        </Link>
        {badges.length > 0 && (
          <div className="card__badges">
            {badges.map((b) => (
              <span key={b.label} className={`tag tag--${b.kind}`}>{b.label}</span>
            ))}
          </div>
        )}
        {discount > 0 && (
          <span className="card__dcto" aria-label={`${discount}% de descuento`}>
            <small>Dcto</small>{discount}%
          </span>
        )}
      </div>

      <div className="card__body">
        {product.brand && <span className="card__brand">{product.brand}</span>}
        <Link to={`/producto/${product.id}`} className="card__name">
          {product.name}
        </Link>
        {spec && <span className="card__attr">{spec}</span>}
        {product.reviews > 0 && <Rating value={product.rating} reviews={product.reviews} />}
        <PriceTag product={product} qty={1} compact />
        {product.promoLabels?.length ? (
          <span className="card__promo" title={product.promoLabels.join(' · ')}>{product.promoLabels[0]}</span>
        ) : null}
        {product.unit && product.unit !== 'un' && <span className="card__unit">Precio por {product.unit}</span>}
        {sinStock && !product.priceUnavailable && <span className="card__nostock">Sin stock</span>}

        <div className="card__actions">
          {hasVariants ? (
            <button className="btn btn--primary card__add" onClick={() => navigate(`/producto/${product.id}`)}>
              Elegir opciones
            </button>
          ) : inCart === 0 ? (
            <button className="btn btn--primary card__add" onClick={() => add(product.id, 1)} disabled={product.priceUnavailable}>
              {product.priceUnavailable ? 'No disponible' : (
                <><Icon name="cart" /> {mode === 'b2b' ? 'Agregar a la orden' : 'Agregar'}</>
              )}
            </button>
          ) : (
            <div className="card__incart" role="group" aria-label="Cantidad en el carro">
              <button onClick={() => setQty(product.id, inCart - 1)} aria-label="Quitar uno">−</button>
              <span className="card__incart-q"><strong>{inCart}</strong> en carro</span>
              <button onClick={() => setQty(product.id, inCart + 1)} aria-label="Agregar uno">+</button>
            </div>
          )}
          <button
            className={`fav card__fav ${faved ? 'is-on' : ''}`}
            onClick={() => wishlist.toggle(product.id)}
            aria-label={faved ? 'Quitar de favoritos' : 'Agregar a favoritos'}
            aria-pressed={faved}
          >
            <Icon name="heart" filled={faved} />
          </button>
        </div>
        {mode === 'b2b' && (
          <button className="card__quote" onClick={() => { add(product.id, 1); navigate('/cotizacion') }}>
            <Icon name="doc" /> Cotizar
          </button>
        )}
      </div>
    </article>
  )
}
