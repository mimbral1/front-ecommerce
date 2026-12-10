import { Link } from '@/nav'
import Icon from '@/components/Icon'
import type { FooterBrandBlock } from '@/cms/blocks'
import { iconName } from '@/cms/render/CmsLink'
import { useSectionMark } from '@/cms/editor/context'

/** Barra de marca: logo + bajada, redes sociales y medios de pago (bloque `footer-brand`). */
export default function FooterBrandBar({ data, sectionId }: { data: FooterBrandBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  return (
    <div className="ft-brand" {...mark}>
      <Link to="/" className="ft-brand__id" aria-label="Mimbral inicio">
        <span className="ft-brand__mark" aria-hidden>
          <svg viewBox="0 0 44 40" width="100%" height="100%"><path d="M7 31 16 9h6L13 31z" fill="#213663" /><path d="M19 31 28 9h6l-9 22z" fill="#213663" /><path d="M31 31 37 16v15z" fill="#b82222" /></svg>
        </span>
        <span className="ft-brand__name">
          <strong>Mimbral</strong>
          <span>{data.tagline}</span>
        </span>
      </Link>

      <div className="ft-social">
        {data.social.map((s) => (
          <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}><Icon name={iconName(s.icon)} /></a>
        ))}
      </div>

      <div className="ft-pay" aria-label={data.paymentsLabel}>
        {data.payments.map((p) => <span key={p}>{p}</span>)}
      </div>
    </div>
  )
}
