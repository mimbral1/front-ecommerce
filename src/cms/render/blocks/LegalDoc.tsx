import { NavLink } from '@/nav'
import type { LegalDocBlock } from '../../blocks'
import RichText from '../RichText'
import { useSectionMark } from '../../editor/context'

/** Documento legal con el menú lateral de documentos (cada uno es su página). */
export default function LegalDocSection({ data, sectionId }: { data: LegalDocBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  return (
    <div className="container legal" {...mark}>
      <aside className="legal__nav">
        <h3>{data.navTitle}</h3>
        <ul>
          {data.nav.map((d) => (
            <li key={d.href}>
              <NavLink to={d.href} className={({ isActive }) => (isActive ? 'is-active' : '')}>
                {d.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </aside>
      <article className="legal__body panel">
        {data.updatedLabel && <p className="legal__updated">{data.updatedLabel}</p>}
        {data.sections.map((s) => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            <RichText body={s.body} />
          </section>
        ))}
      </article>
    </div>
  )
}
