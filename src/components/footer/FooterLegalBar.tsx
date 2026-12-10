import type { FooterLegalBlock } from '@/cms/blocks'
import { CmsLink } from '@/cms/render/CmsLink'
import { useSectionMark } from '@/cms/editor/context'

/** Última línea legal: enlaces secundarios + copyright (bloque `footer-legal`). */
export default function FooterLegalBar({ data, sectionId }: { data: FooterLegalBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  return (
    <div className="ft-legal" {...mark}>
      <div className="ft-legal__inner">
        <nav className="ft-legal__links" aria-label="Enlaces legales">
          {data.links.map((l) => <CmsLink key={l.label} href={l.href}>{l.label}</CmsLink>)}
        </nav>
        <span className="ft-legal__copy">{data.copyright.replace('{year}', String(new Date().getFullYear()))}</span>
      </div>
    </div>
  )
}
