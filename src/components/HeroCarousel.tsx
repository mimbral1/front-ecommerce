import { Link } from '@/nav'
import { getProduct } from '@/data/products'
import { slideProps, useCarousel } from '@/hooks/useCarousel'
import CarouselControls from './CarouselControls'
import ProductImage from './ProductImage'
import { formatCLP } from '@/utils/format'

export interface Slide {
  id: string
  bg: string
  eyebrow: string
  title: string
  ctaLabel: string
  ctaTo: string
  productId?: string
  discount?: number
  /** Imagen del slide (banners del CMS); manda sobre la foto de producto. */
  imageUrl?: string
  imageAlt?: string
  /**
   * Banner de imagen completa (el texto, precios y botón vienen dentro de la
   * imagen, como los de marketing): la imagen ocupa todo el slide y el slide
   * entero es el enlace a `ctaTo`. Requiere `imageUrl`.
   */
  fullImage?: boolean
}

/** `data-cms-section`: marca del editor visual del CMS (sólo en modo editor). */
export default function HeroCarousel({ slides, 'data-cms-section': cmsSection }: { slides: Slide[]; 'data-cms-section'?: string }) {
  const n = slides.length
  const { index, go, setIndex, rootProps } = useCarousel(n)

  return (
    <section
      className="carousel"
      data-cms-section={cmsSection}
      aria-roledescription="carrusel"
      {...rootProps}
    >
      <div className="carousel__track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {slides.map((s, idx) => {
          if (s.fullImage && s.imageUrl) {
            return (
              <Link to={s.ctaTo} className="slide slide--banner" key={s.id} aria-label={s.imageAlt ?? s.title} {...slideProps(idx, index)}>
                <img
                  src={s.imageUrl}
                  alt={s.imageAlt ?? s.title}
                  className="slide__banner"
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                />
              </Link>
            )
          }
          const product = s.productId ? getProduct(s.productId) : undefined
          return (
            <div className="slide" key={s.id} style={{ background: s.bg }} {...slideProps(idx, index)}>
              <div className="slide__content">
                <span className="slide__eyebrow">{s.eyebrow}</span>
                <h2 className="slide__title">{s.title}</h2>
                {product && (
                  <div className="slide__price">
                    <span className="slide__now">{formatCLP(product.retailOffer ?? product.retailPrice)}</span>
                    {product.retailOffer && <span className="slide__was">{formatCLP(product.retailPrice)}</span>}
                  </div>
                )}
                <Link to={s.ctaTo} className="btn btn--primary btn--lg slide__cta">{s.ctaLabel}</Link>
                <span className="slide__webpay">Webpay · 12 cuotas sin interés</span>
              </div>
              <div className="slide__art">
                {s.imageUrl ? (
                  <img src={s.imageUrl} alt={s.imageAlt ?? ''} className="slide__img slide__img--photo" loading="lazy" />
                ) : product ? (
                  <ProductImage product={product} className="slide__img" />
                ) : null}
                {s.discount ? (
                  <span className="slide__dcto"><strong>{s.discount}%</strong><span>DE DCTO.</span></span>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>

      <CarouselControls n={n} index={index} go={go} setIndex={setIndex} />
    </section>
  )
}
