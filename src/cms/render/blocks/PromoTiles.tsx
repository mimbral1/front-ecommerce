import type { CSSProperties } from 'react'
import type { PromoTilesBlock } from '../../blocks'
import { CmsLink } from '../CmsLink'
import { useVisibility } from '../useVisibility'
import { useSectionMark } from '../../editor/context'

type Tile = PromoTilesBlock['items'][number]

function tileStyle(t: Tile): CSSProperties | undefined {
  if (t.imageUrl) return { background: `${t.background ? `${t.background} ` : ''}url(${t.imageUrl}) center / cover` }
  return t.background ? { background: t.background } : undefined
}

/** Banners de la portada (`banner`) y mosaico de Inspiración (`inspo`). */
export default function PromoTilesSection({ data, sectionId }: { data: PromoTilesBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { items: visibleItems } = useVisibility()
  const items = visibleItems(data.items)
  const title = data.title ? <h2 className="section-title" {...mark}>{data.title}</h2> : null

  if (data.variant === 'inspo') {
    return (
      <>
        {title}
        <div className="inspo" {...mark}>
          {items.map((idea) => (
            <CmsLink href={idea.href} className="inspo__tile" key={idea.title} style={tileStyle(idea)}>
              {idea.tag && <span className="inspo__tag">{idea.tag}</span>}
              <div className="inspo__overlay">
                <h3>{idea.title}</h3>
                <span className="inspo__link">{idea.linkLabel}</span>
              </div>
            </CmsLink>
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      {title}
      <section className="banners" {...mark}>
        {items.map((b) => (
          <CmsLink
            key={b.title}
            href={b.href}
            className={`banner${b.tone ? ` banner--${b.tone}` : ''}`}
            style={tileStyle(b)}
          >
            <div>
              {b.tag && <span className="banner__kick">{b.tag}</span>}
              <h3>{b.title}</h3>
              <span className="banner__link">{b.linkLabel}</span>
            </div>
          </CmsLink>
        ))}
      </section>
    </>
  )
}
