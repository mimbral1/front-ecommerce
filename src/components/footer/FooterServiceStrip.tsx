import Icon from '@/components/Icon'
import type { FooterServiceStripBlock } from '@/cms/blocks'
import { CmsLink, iconName } from '@/cms/render/CmsLink'
import { useSectionMark } from '@/cms/editor/context'

/** Franja compacta de accesos rápidos al inicio del footer (bloque `footer-service-strip`). */
export default function FooterServiceStrip({ data, sectionId }: { data: FooterServiceStripBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  return (
    <div className="ft-strip" {...mark}>
      {data.items.map((it) => (
        <CmsLink key={it.title} href={it.href} className="ft-strip__item">
          <span className="ft-strip__ic"><Icon name={iconName(it.icon)} /></span>
          <span className="ft-strip__txt">
            <strong>{it.title}</strong>
            <span>{it.text}</span>
          </span>
        </CmsLink>
      ))}
    </div>
  )
}
