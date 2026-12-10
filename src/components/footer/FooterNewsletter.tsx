import { useState, type FormEvent } from 'react'
import Icon from '@/components/Icon'
import type { FooterNewsletterBlock } from '@/cms/blocks'
import { useSectionMark } from '@/cms/editor/context'

/** Newsletter compacto: texto a la izquierda, input + botón a la derecha (bloque `footer-newsletter`). */
export default function FooterNewsletter({ data, sectionId }: { data: FooterNewsletterBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const [news, setNews] = useState<'idle' | 'sending' | 'done'>('idle')
  const onNews = (e: FormEvent) => {
    e.preventDefault()
    if (news !== 'idle') return
    setNews('sending')
    setTimeout(() => setNews('done'), 700)
  }

  return (
    <div className="ft-news" {...mark}>
      <div className="ft-news__text">
        <strong>{data.title}</strong>
        <span>{data.text}</span>
      </div>
      {news === 'done' ? (
        <p className="ft-news__ok" role="status"><Icon name="check" />{` ${data.successText}`}</p>
      ) : (
        <form className="ft-news__form" onSubmit={onNews}>
          <input type="email" inputMode="email" autoComplete="email" placeholder="Tu correo electrónico" aria-label="Correo electrónico" required disabled={news === 'sending'} />
          <button type="submit" className="btn btn--primary" disabled={news === 'sending'}>{news === 'sending' ? 'Enviando…' : data.buttonLabel}</button>
        </form>
      )}
    </div>
  )
}
