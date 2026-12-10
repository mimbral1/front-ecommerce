import PageHero from '@/components/PageHero'
import Icon from '@/components/Icon'
import type { PageHeroBlock } from '../../blocks'
import { CmsLink, actionClassName, iconName } from '../CmsLink'
import { useVisibility } from '../useVisibility'
import { useSectionMark } from '../../editor/context'

/** Cabecera de página: azul con migas (default) o la grande de Empresas (b2b). */
export default function PageHeroSection({ data, sectionId }: { data: PageHeroBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { visible, items } = useVisibility()
  const actions = items(data.actions)
  const links = actions.map((a) => (
    <CmsLink key={`${a.label}-${a.href}`} href={a.href} className={actionClassName(a.style)}>
      {a.icon && <Icon name={iconName(a.icon)} />}{a.icon ? ` ${a.label}` : a.label}
    </CmsLink>
  ))

  if (data.variant !== 'b2b') {
    return (
      <PageHero eyebrow={data.eyebrow} title={data.title} subtitle={data.subtitle} crumb={data.crumb} {...mark}>
        {links.length ? links : undefined}
      </PageHero>
    )
  }

  const note = data.note && visible(data.note.visibility) ? data.note : undefined
  return (
    <section className="b2bhero" {...mark}>
      <div>
        {data.eyebrow && <span className="hero__eyebrow">{data.eyebrow}</span>}
        <h1>{data.title}</h1>
        {data.subtitle && <p>{data.subtitle}</p>}
        {links.length > 0 && <div className="hero__cta">{links}</div>}
        {note && (
          <p className="b2bhero__note">
            {note.icon && <Icon name={iconName(note.icon)} />}{note.icon ? ` ${note.text}` : note.text}
          </p>
        )}
      </div>
      {data.artIcon && <div className="b2bhero__art" aria-hidden><Icon name={iconName(data.artIcon)} /></div>}
    </section>
  )
}
