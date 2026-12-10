import { useEffect, useState } from 'react'
import { Link } from '@/nav'
import { getProduct } from '@/data/products'
import ProductImage from './ProductImage'
import Icon from './Icon'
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
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const n = slides.length

  useEffect(() => {
    if (n <= 1 || paused) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) return
    const t = setInterval(() => setI((v) => (v + 1) % n), 5500)
    return () => clearInterval(t)
  }, [n, paused])

  const go = (d: number) => setI((v) => (v + d + n) % n)

  return (
    <section
      className="carousel"
      data-cms-section={cmsSection}
      aria-roledescription="carrusel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="carousel__track" style={{ transform: `translateX(-${i * 100}%)` }}>
        {slides.map((s, idx) => {
          if (s.fullImage && s.imageUrl) {
            return (
              <Link to={s.ctaTo} className="slide slide--banner" key={s.id} aria-label={s.imageAlt ?? s.title}>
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
            <div className="slide" key={s.id} style={{ background: s.bg }}>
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

      {n > 1 && (
        <>
          <button className="carousel__nav carousel__nav--prev" onClick={() => go(-1)} aria-label="Anterior">
            <Icon name="chevron" size={22} className="carousel__chev carousel__chev--prev" />
          </button>
          <button className="carousel__nav carousel__nav--next" onClick={() => go(1)} aria-label="Siguiente">
            <Icon name="chevron" size={22} className="carousel__chev" />
          </button>
          <div className="carousel__dots">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                className={`carousel__dot ${idx === i ? 'is-active' : ''}`}
                onClick={() => setI(idx)}
                aria-label={`Ir al slide ${idx + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
