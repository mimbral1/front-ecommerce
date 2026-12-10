import { useState, type FormEvent } from 'react'
import Icon from '@/components/Icon'
import type { CreditRequestBlock } from '../../blocks'
import { CmsLink, actionClassName } from '../CmsLink'
import { useCmsPageData } from '../CmsPageContext'
import { CompactList } from './FeatureList'
import { useSectionMark } from '../../editor/context'

/**
 * Solicitud de línea de crédito. El formulario sigue siendo de muestra (no se
 * envía a ningún servicio), igual que hoy. Al enviarlo, la confirmación ocupa
 * la página completa, como antes.
 */
export default function CreditRequestSection({ data, sectionId }: { data: CreditRequestBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { replacePage } = useCmsPageData()
  const [sent, setSent] = useState(false)

  const success = (
    <div className="container confirm" {...mark}>
      <div className="confirm__check"><Icon name="check" /></div>
      <h1>{data.success.title}</h1>
      <p>{data.success.text}</p>
      <CmsLink href={data.success.action.href} className={actionClassName(data.success.action.style)}>
        {data.success.action.label}
      </CmsLink>
    </div>
  )

  if (sent) return success

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (replacePage) replacePage(success)
    else setSent(true)
  }

  return (
    <div className="container cat-layout" {...mark}>
      <aside className="filters">
        <h3>{data.benefitsTitle}</h3>
        <CompactList items={data.benefits} />
      </aside>
      <section>
        <form className="panel" onSubmit={onSubmit}>
          <h2>{data.formTitle}</h2>
          <div className="formgrid">
            <label>Razón social<input required placeholder="Empresa Ltda." /></label>
            <label>RUT empresa<input required placeholder="76.123.456-7" /></label>
            <label>Giro<input placeholder="Construcción" /></label>
            <label>Años de operación<input type="number" min={0} placeholder="3" /></label>
            <label>Representante legal<input required placeholder="Nombre" /></label>
            <label>Email<input type="email" required placeholder="correo@empresa.cl" /></label>
            <label>Teléfono<input required placeholder="+56 9 ..." /></label>
            <label>Cupo solicitado (CLP)<input type="number" min={0} placeholder="5000000" /></label>
            <label className="formgrid__full">Comentarios<textarea rows={3} placeholder="Cuéntanos sobre tu empresa" /></label>
          </div>
          <label className="credit-check">
            <input type="checkbox" required />{` ${data.consentText}`}
          </label>
          <button type="submit" className="btn btn--primary btn--block">{data.submitLabel}</button>
        </form>
      </section>
    </div>
  )
}
