import Icon from '@/components/Icon'
import { useLocation } from '@/nav'
import type { LinkCardItem, LinkCardsBlock } from '../../blocks'
import { CmsLink, iconName } from '../CmsLink'
import { useVisibility } from '../useVisibility'
import { useSectionMark, type SectionMark } from '../../editor/context'

/** Accesos rápidos de «En tienda» (tarjetas grandes y chicas; sin enlace = botón). */
export function QuickCards({ items, mark }: { items: LinkCardItem[]; mark?: SectionMark }) {
  return (
    <div className="et-quick" {...mark}>
      {items.map((q) => {
        const inner = (
          <>
            <span className="et-quick__ic"><Icon name={iconName(q.icon)} /></span>
            <span className="et-quick__label">{q.title}</span>
          </>
        )
        const cls = `et-quick__card ${q.big ? 'et-quick__card--big' : ''}`
        return q.href
          ? <CmsLink key={q.title} href={q.href} className={cls}>{inner}</CmsLink>
          : <button key={q.title} className={cls}>{inner}</button>
      })}
    </div>
  )
}

/** Temas de ayuda: el tema del ancla actual (#pagos…) queda marcado. */
function Chips({ data, items, mark }: { data: LinkCardsBlock; items: LinkCardItem[]; mark: SectionMark }) {
  const { hash } = useLocation()
  const hashId = hash.slice(1)
  return (
    <nav className="help-topics" aria-label={data.title} {...mark}>
      {items.map((t) => {
        const anchor = t.href.includes('#') ? t.href.slice(t.href.indexOf('#') + 1) : undefined
        return (
          <CmsLink key={t.href} href={t.href} className={`help-topic ${hashId === anchor ? 'is-active' : ''}`}>
            <span className="help-topic__ic"><Icon name={iconName(t.icon)} /></span>
            {t.title}
          </CmsLink>
        )
      })}
    </nav>
  )
}

/** Grillas de tarjetas con enlace (accesos, proyectos, herramientas, servicios…). */
export default function LinkCardsSection({ data, sectionId }: { data: LinkCardsBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { items: visibleItems } = useVisibility()
  const items = visibleItems(data.items)

  switch (data.variant) {
    case 'quickstart':
      return (
        <section className="quickstart" aria-labelledby="quickstart-title" {...mark}>
          <div className="row__head">
            <div>
              <h2 className="section-title" id="quickstart-title">{data.title}</h2>
              {data.subtitle && <p className="section-subtitle">{data.subtitle}</p>}
            </div>
          </div>
          <div className="quickstart__grid">
            {items.map((task) => (
              <CmsLink key={task.title} href={task.href} className="quickstart__card">
                <span className="quickstart__icon"><Icon name={iconName(task.icon)} /></span>
                <span className="quickstart__copy">
                  <strong>{task.title}</strong>
                  <span>{task.text}</span>
                </span>
                <Icon name="chevron" className="quickstart__chev" />
              </CmsLink>
            ))}
          </div>
        </section>
      )
    case 'project':
      return (
        <section className="projects" {...mark}>
          <div className="row__head"><h2 className="section-title">{data.title}</h2></div>
          <div className="projects__grid">
            {items.map((p) => (
              <CmsLink key={p.title} href={p.href} className="projcard">
                <span className="projcard__icon"><Icon name={iconName(p.icon)} /></span>
                <span className="projcard__label">{p.title}</span>
                <Icon name="chevron" className="projcard__chev" />
              </CmsLink>
            ))}
          </div>
        </section>
      )
    case 'tool':
      return (
        <section className="b2b-tools" aria-labelledby="b2b-tools-title" {...mark}>
          <div className="row__head">
            <div>
              <h2 className="section-title" id="b2b-tools-title">{data.title}</h2>
              {data.subtitle && <p className="section-subtitle">{data.subtitle}</p>}
            </div>
          </div>
          <div className="b2b-tools__grid">
            {items.map((tool) => (
              <CmsLink key={tool.title} href={tool.href} className="b2b-tool">
                <span className="b2b-tool__icon"><Icon name={iconName(tool.icon)} /></span>
                <strong>{tool.title}</strong>
                <span>{tool.text}</span>
                {tool.ctaLabel && <em>{tool.ctaLabel}</em>}
              </CmsLink>
            ))}
          </div>
        </section>
      )
    case 'service':
      return (
        <div className="svc-grid" {...mark}>
          {items.map((s) => (
            <article className="svc-card" id={s.anchorId} key={s.anchorId ?? s.title}>
              <span className="svc-card__ic"><Icon name={iconName(s.icon)} /></span>
              <h2 className="svc-card__title">{s.title}</h2>
              <p className="svc-card__desc">{s.text}</p>
              <CmsLink href={s.href} className="svc-card__cta">
                {s.ctaLabel} <Icon name="chevron" />
              </CmsLink>
            </article>
          ))}
        </div>
      )
    case 'chip':
      return <Chips data={data} items={items} mark={mark} />
    case 'quick':
      return <QuickCards items={items} mark={mark} />
    default:
      return null
  }
}
