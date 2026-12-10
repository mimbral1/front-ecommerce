import type { BrandStripBlock } from '../../blocks'
import { CmsLink } from '../CmsLink'
import { useSectionMark } from '../../editor/context'

/** Franja de marcas con su inicial (o logo) y categoría. */
export default function BrandStripSection({ data, sectionId }: { data: BrandStripBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  return (
    <section className="brandstrip" {...mark}>
      <div className="row__head">
        <span className="brandstrip__label">{data.label}</span>
        {data.more && <CmsLink href={data.more.href} className="row__more">{data.more.label}</CmsLink>}
      </div>
      <div className="brandgrid">
        {data.items.map((b) => (
          <CmsLink key={b.name} href={b.href} className="brandcard">
            <span className="brandcard__logo" style={{ background: b.color }}>
              {b.logoUrl ? <img src={b.logoUrl} alt="" loading="lazy" /> : b.name[0]}
            </span>
            <span className="brandcard__body">
              <strong>{b.name}</strong>
              <span>{b.category}</span>
            </span>
          </CmsLink>
        ))}
      </div>
    </section>
  )
}
