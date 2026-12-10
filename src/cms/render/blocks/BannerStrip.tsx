import { Link } from '@/nav'
import { cmsStripBanners } from '@/hooks/useBffHome'
import type { BannerStripBlock } from '../../blocks'
import { useCmsPageData } from '../CmsPageContext'
import { useSectionMark } from '../../editor/context'

/** Franja de banners publicados en el CMS que no son del carrusel principal. */
export default function BannerStripSection({ sectionId }: { data: BannerStripBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { home } = useCmsPageData()
  const stripBanners = home?.live ? cmsStripBanners(home.home) : []
  if (!stripBanners.length) return null
  return (
    <section className="cmsbanners" aria-label="Promociones" {...mark}>
      {stripBanners.map((b) => (
        <Link key={b.id} to={b.targetUrl?.startsWith('/') ? b.targetUrl : '/ofertas'}>
          <img src={(b.desktopImageUrl ?? b.mobileImageUrl)!} alt={b.altText ?? b.name} loading="lazy" />
        </Link>
      ))}
    </section>
  )
}
