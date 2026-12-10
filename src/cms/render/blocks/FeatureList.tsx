import Icon from '@/components/Icon'
import type { FeatureListBlock, IconItem } from '../../blocks'
import { iconName } from '../CmsLink'
import { useVisibility } from '../useVisibility'
import { useSectionMark, type SectionMark } from '../../editor/context'

/** Lista lateral con ícono, título y texto (beneficios del crédito). */
export function CompactList({ items }: { items: IconItem[] }) {
  return (
    <ul className="creditbenefits">
      {items.map((b) => (
        <li key={b.title}>
          <span className="creditbenefits__icon"><Icon name={iconName(b.icon)} /></span>
          <div>
            <strong>{b.title}</strong>
            <span>{b.text}</span>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Servicios de la tienda: íconos pequeños en grilla («En tienda»). */
export function ServicesGrid({ title, items, mark }: { title?: string; items: IconItem[]; mark?: SectionMark }) {
  return (
    <section className="et-services" {...mark}>
      {title && <h2 className="section-title">{title}</h2>}
      <div className="et-services__grid">
        {items.map((s) => (
          <div className="et-service" key={s.title}>
            <span className="et-service__ic"><Icon name={iconName(s.icon)} /></span>
            <span>{s.title}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

/** Listas de ítems con ícono (beneficios, valores, pasos, servicios…). */
export default function FeatureListSection({ data, sectionId }: { data: FeatureListBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { items: visibleItems } = useVisibility()
  const items = visibleItems(data.items)

  switch (data.variant) {
    case 'perks':
      return (
        <section className="b2bperks" {...mark}>
          {items.map((p) => (
            <div className="b2bperks__item" key={p.title}>
              <span className="b2bperks__icon"><Icon name={iconName(p.icon)} /></span>
              <strong>{p.title}</strong>
              <span>{p.text}</span>
            </div>
          ))}
        </section>
      )
    case 'values':
      return (
        <section className="row" {...mark}>
          {data.title && <h2 className="section-title">{data.title}</h2>}
          <div className="about-values">
            {items.map((v) => (
              <article className="value-card" key={v.title}>
                <span className="value-card__icon"><Icon name={iconName(v.icon)} /></span>
                <h3>{v.title}</h3>
                <p>{v.text}</p>
              </article>
            ))}
          </div>
        </section>
      )
    case 'features':
      return (
        <section className="features" {...mark}>
          {data.title && <h2 className="section-title">{data.title}</h2>}
          <div className="features__grid">
            {items.map((f) => (
              <article key={f.title}>
                <span className="features__icon"><Icon name={iconName(f.icon)} /></span>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </section>
      )
    case 'steps':
      // Con título: pasos con ícono (Gift Cards). Sin título: franja de pasos
      // numerados de Empresas, nombrada con `ariaLabel`.
      if (!data.title) {
        return (
          <section className="b2b-steps" aria-label={data.ariaLabel} {...mark}>
            {items.map((step, index) => (
              <div className="b2b-step" key={step.title}>
                <span>{index + 1}</span>
                <strong>{step.title}</strong>
              </div>
            ))}
          </section>
        )
      }
      return (
        <section className="row" {...mark}>
          <h2 className="section-title">{data.title}</h2>
          <ol className="gc-steps">
            {items.map((s, i) => (
              <li className="gc-step" key={s.title}>
                <span className="gc-step__n">{i + 1}</span>
                <span className="gc-step__ic"><Icon name={iconName(s.icon)} /></span>
                <strong>{s.title}</strong>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        </section>
      )
    case 'compact':
      return (
        <section className="row" {...mark}>
          {data.title && <h2 className="section-title">{data.title}</h2>}
          <CompactList items={items} />
        </section>
      )
    case 'services':
      return <ServicesGrid title={data.title} items={items} mark={mark} />
    default:
      return null
  }
}
