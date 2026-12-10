import { useEffect, useState } from 'react'
import { useLocation } from '@/nav'
import Icon from '@/components/Icon'
import type { FaqBlock } from '../../blocks'
import { CmsLink, actionClassName, iconName } from '../CmsLink'
import { inline } from '../RichText'

/** Preguntas frecuentes (acordeón) con tarjeta de contacto al costado. */
export default function FaqSection({ data }: { data: FaqBlock }) {
  const faqs = data.items
  const { hash } = useLocation()
  const hashId = hash.slice(1)
  const indexFromHash = () => {
    const i = faqs.findIndex((f) => f.id === hashId)
    return i >= 0 ? i : 0
  }
  const [open, setOpen] = useState<number | null>(indexFromHash())

  // Al llegar con un ancla (#pagos, #devoluciones…), abre esa pregunta.
  useEffect(() => {
    const i = faqs.findIndex((f) => f.id === hashId)
    if (i >= 0) setOpen(i)
  }, [hashId, faqs])

  const contact = data.contact
  return (
    <>
      {data.title && <h2 className="section-title">{data.title}</h2>}
      <div className="help">
        <div className="faq">
          {faqs.map((f, i) => (
            <div className={`faq__item ${open === i ? 'is-open' : ''}`} id={f.id} key={f.id}>
              <button className="faq__q" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
                {f.question}
                <span className="faq__icon" aria-hidden>{open === i ? '−' : '+'}</span>
              </button>
              {open === i && <div className="faq__a">{inline(f.answer)}</div>}
            </div>
          ))}
        </div>
        {contact && (
          <aside className="help__contact">
            <h3>{contact.title}</h3>
            <ul>
              {contact.lines.map((l, i) => (
                <li key={i}>{l.icon && <Icon name={iconName(l.icon)} />} {inline(l.text)}</li>
              ))}
            </ul>
            {contact.actions.map((a) => (
              <CmsLink key={`${a.label}-${a.href}`} href={a.href} className={actionClassName(a.style, 'block')}>
                {a.label}
              </CmsLink>
            ))}
          </aside>
        )}
      </div>
    </>
  )
}
