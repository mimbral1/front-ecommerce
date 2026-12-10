import type { CtaBandBlock } from '../../blocks'
import { CmsLink, actionClassName } from '../CmsLink'
import { useVisibility } from '../useVisibility'

/** Franja azul de cierre con una o más acciones. */
export default function CtaBandSection({ data }: { data: CtaBandBlock }) {
  const { items } = useVisibility()
  const links = items(data.actions).map((a) => (
    <CmsLink key={`${a.label}-${a.href}`} href={a.href} className={actionClassName(a.style, 'lg')}>
      {a.label}
    </CmsLink>
  ))
  return (
    <section className="ctaband">
      <div>
        <h2>{data.title}</h2>
        {data.text && <p>{data.text}</p>}
      </div>
      {links.length > 1 ? <div className="ctaband__actions">{links}</div> : links}
    </section>
  )
}
