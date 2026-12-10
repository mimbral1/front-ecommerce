import HeroCarousel, { type Slide } from '@/components/HeroCarousel'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import { cmsSlides } from '@/hooks/useBffHome'
import type { HeroCarouselBlock } from '../../blocks'
import { useCmsPageData } from '../CmsPageContext'
import { resolveHref } from '../href'
import { useVisibility } from '../useVisibility'
import { useSectionMark } from '../../editor/context'

/**
 * Carrusel principal: los banners publicados en el CMS (imágenes en
 * Cloudinary). Sin banners publicados, las diapositivas de respaldo visibles
 * para el modo/sesión (hoy sólo Empresas tiene); si tampoco hay, no hay hero.
 */
export default function HeroCarouselSection({ data, sectionId }: { data: HeroCarouselBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { home } = useCmsPageData()
  const { roots } = useCategoryTree()
  const { items } = useVisibility()

  const fromCms = home?.live ? cmsSlides(home.home) : []
  if (fromCms.length) return <HeroCarousel slides={fromCms} {...mark} />

  const fallback: Slide[] = items(data.fallbackSlides).map((s, i) => ({
    id: `respaldo-${i + 1}`,
    bg: s.background ?? '',
    eyebrow: s.eyebrow ?? '',
    title: s.title,
    ctaLabel: s.ctaLabel,
    ctaTo: resolveHref(s.href, roots),
  }))
  return fallback.length ? <HeroCarousel slides={fallback} {...mark} /> : null
}
