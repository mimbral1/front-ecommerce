import type { ReactNode } from 'react'
import CarouselControls from '@/components/CarouselControls'
import { optimizedImage } from '@/hooks/useBffHome'
import { slideProps, useCarousel } from '@/hooks/useCarousel'
import type { ImageBannerBlock } from '../../blocks'
import { useSectionMark } from '../../editor/context'
import EditorGap from '../../editor/EditorGap'
import { CmsLink } from '../CmsLink'
import { useVisibility } from '../useVisibility'

type BannerSlide = ImageBannerBlock['slides'][number]

const hasText = (s: BannerSlide) => Boolean(s.eyebrow || s.title || s.text || s.ctaLabel)

/** La diapositiva entera es el enlace; el botón es sólo su aspecto. */
function SlideLink({ href, className, children }: { href?: string; className: string; children: ReactNode }) {
  return href
    ? <CmsLink href={href} className={className}>{children}</CmsLink>
    : <div className={className}>{children}</div>
}

function SlideView({ slide }: { slide: BannerSlide }) {
  const mobile = optimizedImage(slide.mobileImageUrl)
  const withText = hasText(slide)
  return (
    <SlideLink href={slide.href} className={`imgban__slide${withText ? ' imgban__slide--text' : ''}`}>
      <picture className="imgban__media">
        {mobile && <source media="(max-width: 540px)" srcSet={mobile} />}
        <img src={optimizedImage(slide.imageUrl)} alt={slide.alt ?? ''} className="imgban__img" loading="lazy" decoding="async" />
      </picture>
      {withText && (
        <div className="imgban__content">
          {slide.eyebrow && <span className="imgban__eyebrow">{slide.eyebrow}</span>}
          {slide.title && <h2 className="imgban__title">{slide.title}</h2>}
          {slide.text && <p className="imgban__text">{slide.text}</p>}
          {slide.ctaLabel && <span className="btn btn--primary imgban__cta">{slide.ctaLabel}</span>}
        </div>
      )}
    </SlideLink>
  )
}

/**
 * «Banner con imagen»: una imagen, o varias en carrusel. Va dentro del ancho del
 * contenido, como las demás secciones: el único que llega a los bordes de la
 * ventana es el carrusel principal de la portada (`.home > .carousel`).
 */
export default function ImageBannerSection({ data, sectionId }: { data: ImageBannerBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { items } = useVisibility()
  const all = Array.isArray(data.slides) ? data.slides : []
  const slides = items(all).filter((s) => s?.imageUrl)
  const n = slides.length
  const { index, go, setIndex, stopped, toggleStopped, rootProps } = useCarousel(n)

  if (!n) {
    return (
      <EditorGap mark={mark}>
        {all.some((s) => s?.imageUrl)
          ? 'Banner con imagen: ninguna de sus imágenes se muestra a este tipo de cliente.'
          : 'Banner con imagen: agrega una imagen.'}
      </EditorGap>
    )
  }

  const size = data.size === 'small' ? 'small' : 'large'
  const layout = data.layout === 'floating' || data.layout === 'fixed' ? data.layout : 'standard'
  // Sin imagen de teléfono ni texto, se conserva la proporción de escritorio:
  // recortarla dejaría fuera el texto que viene dentro de la imagen.
  const wide = slides.every((s) => !s.mobileImageUrl && !hasText(s))
  const className = [
    'imgban',
    `imgban--${size}`,
    `imgban--${layout}`,
    wide && 'imgban--wide',
    slides.some(hasText) && 'imgban--text',
  ].filter(Boolean).join(' ')

  if (n === 1) {
    return (
      <section className={className} {...mark}>
        <div className="imgban__frame"><SlideView slide={slides[0]} /></div>
      </section>
    )
  }
  return (
    <section className={className} aria-roledescription="carrusel" aria-label="Promociones" {...rootProps} {...mark}>
      <div className="carousel imgban__frame">
        <div className="carousel__track" style={{ transform: `translateX(-${index * 100}%)` }}>
          {slides.map((s, i) => (
            <div
              key={`${i}-${s.imageUrl}`}
              className="imgban__item"
              role="group"
              aria-roledescription="diapositiva"
              aria-label={`${i + 1} de ${n}`}
              {...slideProps(i, index)}
            >
              <SlideView slide={s} />
            </div>
          ))}
        </div>
        <CarouselControls n={n} index={index} go={go} setIndex={setIndex} stopped={stopped} onToggleStopped={toggleStopped} />
      </div>
    </section>
  )
}
