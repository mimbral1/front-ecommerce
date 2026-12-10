import Icon from '@/components/Icon'
import type { JobListBlock } from '../../blocks'
import { CmsLink, actionClassName } from '../CmsLink'
import { inline } from '../RichText'
import { useSectionMark } from '../../editor/context'

/** Vacantes abiertas con botón de postulación y nota al pie. */
export default function JobListSection({ data, sectionId }: { data: JobListBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { action } = data
  return (
    <section className="row" {...mark}>
      <h2 className="section-title">{data.title}</h2>
      <ul className="joblist">
        {data.items.map((j) => (
          <li className="jobrow" key={j.title}>
            <div className="jobrow__info">
              <strong>{j.title}</strong>
              <span><Icon name="building" /> {j.area} · <Icon name="pin" /> {j.place}</span>
            </div>
            <CmsLink href={action.href} className={actionClassName(action.style ?? 'ghost')}>{action.label}</CmsLink>
          </li>
        ))}
      </ul>
      {data.note && <p className="joblist__note">{inline(data.note)}</p>}
    </section>
  )
}
