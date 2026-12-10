import { useState } from 'react'
import Icon from '@/components/Icon'
import { formatCLP } from '@/utils/format'
import type { GiftCardBlock } from '../../blocks'
import { iconName } from '../CmsLink'
import { useSectionMark } from '../../editor/context'

/**
 * Diseño y compra de Gift Card: vista previa en vivo + formulario. La compra
 * sigue siendo de muestra (no se conecta a pago), igual que hoy.
 */
export default function GiftCardSection({ data, sectionId }: { data: GiftCardBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const amounts = data.amounts
  // Monto inicial: el del medio de la lista (hoy, $30.000).
  const [amount, setAmount] = useState(amounts[Math.floor(amounts.length / 2)] ?? 0)
  const [custom, setCustom] = useState('')
  const [to, setTo] = useState('')
  const [from, setFrom] = useState('')

  const customValue = Number(custom.replace(/\D/g, ''))
  const value = custom ? customValue : amount

  return (
    <div className="gc-layout" {...mark}>
      {/* Vista previa de la tarjeta */}
      <div className="gc-preview">
        <div className="gc-card" role="img" aria-label={`Gift Card Mimbral por ${formatCLP(value || 0)}`}>
          <span className="gc-card__mark" aria-hidden>
            <svg viewBox="0 0 44 40"><path d="M7 31 16 9h6L13 31z" /><path d="M19 31 28 9h6l-9 22z" /><path d="M31 31 37 16v15z" className="gc-card__mark-accent" /></svg>
          </span>
          <div className="gc-card__top">
            <span className="gc-card__brand">Mimbral</span>
            <span className="gc-card__type">Gift Card</span>
          </div>
          <span className="gc-card__chip" aria-hidden />
          <div className="gc-card__foot">
            <span className="gc-card__label">{to ? `Para ${to}` : 'Para quien más quieres'}</span>
            <strong className="gc-card__value">{formatCLP(value || 0)}</strong>
            <span className="gc-card__from">{from ? `De parte de ${from}` : 'Un regalo Mimbral'}</span>
          </div>
        </div>

        <ul className="gc-benefits">
          {data.benefits.map((b) => (
            <li key={b.title}>
              <span className="gc-benefit__ic"><Icon name={iconName(b.icon)} /></span>
              <span>
                <strong>{b.title}</strong>
                <small>{b.text}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Panel de compra */}
      <form className="gc-buy panel" onSubmit={(e) => e.preventDefault()}>
        <h2>{data.formTitle}</h2>

        <span className="gc-field-lbl">Monto</span>
        <div className="gc-amounts">
          {amounts.map((a) => (
            <button
              type="button"
              key={a}
              className={`gc-amount ${!custom && amount === a ? 'is-active' : ''}`}
              onClick={() => { setAmount(a); setCustom('') }}
              aria-pressed={!custom && amount === a}
            >
              {formatCLP(a)}
            </button>
          ))}
        </div>
        <label className="gc-custom">
          Otro monto
          <div className="gc-custom__input">
            <span>$</span>
            <input
              inputMode="numeric"
              placeholder="Ej: 45.000"
              value={custom ? customValue.toLocaleString('es-CL') : ''}
              onChange={(e) => setCustom(e.target.value)}
            />
          </div>
        </label>

        <div className="formgrid">
          <label>Para (nombre)<input value={to} onChange={(e) => setTo(e.target.value)} placeholder="Nombre del destinatario" /></label>
          <label>De parte de<input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Tu nombre" /></label>
          <label>Correo del destinatario<input type="email" placeholder="regalo@ejemplo.cl" /></label>
          <label>Fecha de envío<input type="date" /></label>
          <label className="formgrid__full">Mensaje (opcional)<textarea rows={2} placeholder="¡Feliz cumpleaños! Que disfrutes tu proyecto." /></label>
        </div>

        <button className="btn btn--primary btn--block gc-cta" disabled={!value}>
          Comprar por {formatCLP(value || 0)}
        </button>
        <p className="gc-buy__legal"><Icon name="lock" />{` ${data.legal}`}</p>
      </form>
    </div>
  )
}
