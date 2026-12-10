import { Fragment, type ReactNode } from 'react'
import { Link } from '@/nav'
import { isExternalHref } from './href'

/**
 * Texto enriquecido mínimo y seguro (sin HTML): **negrita** y [texto](enlace).
 * Los párrafos se separan con una línea en blanco.
 */
export function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    if (m[1] !== undefined) out.push(<strong key={k++}>{m[1]}</strong>)
    else {
      const href = m[3]
      out.push(
        isExternalHref(href)
          ? <a key={k++} href={href}>{m[2]}</a>
          : <Link key={k++} to={href}>{m[2]}</Link>,
      )
    }
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export default function RichText({ body }: { body: string }) {
  const paragraphs = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  return (
    <>
      {paragraphs.map((p, i) => (
        <p key={i}>{p.split('\n').map((line, j) => (
          <Fragment key={j}>{j > 0 && <br />}{inline(line)}</Fragment>
        ))}</p>
      ))}
    </>
  )
}
