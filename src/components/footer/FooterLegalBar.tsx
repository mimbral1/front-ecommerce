import type { FooterLegalBlock } from '@/cms/blocks'
import { CmsLink } from '@/cms/render/CmsLink'

/** Última línea legal: enlaces secundarios + copyright (bloque `footer-legal`). */
export default function FooterLegalBar({ data }: { data: FooterLegalBlock }) {
  return (
    <div className="ft-legal">
      <div className="ft-legal__inner">
        <nav className="ft-legal__links" aria-label="Enlaces legales">
          {data.links.map((l) => <CmsLink key={l.label} href={l.href}>{l.label}</CmsLink>)}
        </nav>
        <span className="ft-legal__copy">{data.copyright.replace('{year}', String(new Date().getFullYear()))}</span>
      </div>
    </div>
  )
}
