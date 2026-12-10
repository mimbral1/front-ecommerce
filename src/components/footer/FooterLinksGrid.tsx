import { useEffect, useState } from 'react'
import Icon from '@/components/Icon'
import type { FooterColumnsBlock } from '@/cms/blocks'
import { CmsLink } from '@/cms/render/CmsLink'
import { useSectionMark } from '@/cms/editor/context'

type Col = FooterColumnsBlock['columns'][number]

function Column({ col, openByDefault }: { col: Col; openByDefault: boolean }) {
  return (
    <details className="ft-col" open={openByDefault || undefined}>
      <summary>
        <h3 className="ft-col__title">{col.title}</h3>
        <Icon name="chevron" className="ft-col-chev" />
      </summary>
      <ul>
        {col.links.map((l) => (
          <li key={l.label}><CmsLink href={l.href}>{l.label}</CmsLink></li>
        ))}
      </ul>
    </details>
  )
}

/** Grilla de columnas en desktop / acordeones en mobile (bloque `footer-columns`). */
export default function FooterLinksGrid({ data, sectionId }: { data: FooterColumnsBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  // En desktop las columnas van siempre abiertas; en mobile colapsan.
  const [desktop, setDesktop] = useState(true)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 641px)')
    const sync = () => setDesktop(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  return (
    <nav className={`ft-cols ${desktop ? 'is-desktop' : ''}`} aria-label="Enlaces del pie de página" {...mark}>
      {data.columns.map((c) => <Column key={c.title} col={c} openByDefault={desktop} />)}
    </nav>
  )
}
