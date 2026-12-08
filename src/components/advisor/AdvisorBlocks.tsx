import { useId, useState } from 'react'
import { Link } from '@/nav'
import Icon from '../Icon'
import QuantityStepper from '../QuantityStepper'
import { productPath, safeHex, type AdvisorBlock, type BlockOf } from './advisor.types'
import ProposalView from './ProposalView'
import { CartAction, Comparison, ProductCards, QuickReplies } from './AdvisorProducts'
import { CaseStatus, OrderLookup, OrderStatus } from './AdvisorOrder'

/**
 * Dibuja los bloques del asistente con componentes propios. Todo texto se
 * renderiza como texto (React lo escapa): nunca HTML ni markdown/enlaces
 * generados por el modelo. Los enlaces que sí existen son internos (ficha por
 * SKU, carro, pedidos) o de seguimiento https saneado.
 */
interface Props {
  blocks: AdvisorBlock[]
  /** Texto del mensaje (ya mostrado en la burbuja). */
  messageText: string
  /** Solo el último mensaje del bot acepta respuestas interactivas. */
  interactive: boolean
  onAnswer: (text: string) => void
  /** Última propuesta vista en la conversación (para revalidar un cart_action). */
  proposalId?: string
}

const SUMMARY_LABELS: Record<string, string> = {
  paintArea: 'Superficie a pintar (m²)',
  wallsNet: 'Muros netos (m²)',
  ceilingArea: 'Cielo (m²)',
  coats: 'Manos',
  workers: 'Personas',
  tileArea: 'Superficie a revestir (m²)',
  floorArea: 'Superficie de piso (m²)',
  area: 'Superficie (m²)',
  perimeter: 'Perímetro (m)',
  wastePct: 'Pérdida considerada (%)',
}

export default function AdvisorBlocks({ blocks, messageText, interactive, onAnswer, proposalId }: Props) {
  return (
    <>
      {blocks.map((block, i) => {
        const key = `${block.type}-${i}`
        switch (block.type) {
          case 'text':
            // El texto completo ya va en la burbuja; solo se dibuja si el mensaje vino vacío.
            return messageText.trim() ? null : (
              <p key={key} className="adv-bubble">
                {block.text}
              </p>
            )
          case 'warning':
            return (
              <div key={key} className="adv-warning" role="note">
                <Icon name="shield" />
                <span>{block.text}</span>
              </div>
            )
          case 'options':
            return interactive ? <OptionsInput key={key} block={block} onAnswer={onAnswer} /> : null
          case 'number_input':
            return interactive ? <NumberInput key={key} block={block} onAnswer={onAnswer} /> : null
          case 'dimensions_input':
            return interactive ? <DimensionsInput key={key} block={block} onAnswer={onAnswer} /> : null
          case 'counts_input':
            return interactive ? <CountsInput key={key} block={block} onAnswer={onAnswer} /> : null
          case 'materials_summary':
            return <MaterialsSummary key={key} block={block} />
          case 'proposal':
            return <ProposalView key={key} proposal={block.proposal} />
          case 'product_cards':
            return <ProductCards key={key} block={block} interactive={interactive} />
          case 'comparison':
            return <Comparison key={key} block={block} />
          case 'quick_replies':
            return interactive ? <QuickReplies key={key} block={block} onAnswer={onAnswer} /> : null
          case 'cart_action':
            return <CartAction key={key} block={block} interactive={interactive} proposalId={proposalId} />
          case 'human_handoff':
            return (
              <div key={key} className="adv-handoff" role="note">
                <Icon name="headset" />
                <div>
                  <strong>Un ejecutivo de Mimbral continuará esta conversación</strong>
                  <p>Te responderá aquí mismo, en este chat. Puedes seguir navegando: guardamos la conversación mientras tengas abierta esta sesión.</p>
                </div>
              </div>
            )
          case 'order_lookup':
            return <OrderLookup key={key} block={block} />
          case 'order_status':
            return <OrderStatus key={key} block={block} />
          case 'case_status':
            return <CaseStatus key={key} block={block} />
          case 'confirm_request':
            return <ConfirmRequest key={key} block={block} interactive={interactive} onAnswer={onAnswer} />
          case 'specialists':
            return <Specialists key={key} block={block} />
          case 'sources':
            return <Sources key={key} block={block} />
          case 'palette':
            return <Palette key={key} block={block} />
          default:
            // Tipo desconocido (evolución aditiva del backend): se ignora.
            return null
        }
      })}
    </>
  )
}

/* ------------------------------------------------------------ informativos */

function MaterialsSummary({ block }: { block: BlockOf<'materials_summary'> }) {
  const entries = Object.entries(block.summary).filter(([k, v]) => SUMMARY_LABELS[k] && (typeof v === 'number' || typeof v === 'string'))
  const assumptions = Array.isArray(block.assumptions) ? block.assumptions.filter((a) => typeof a === 'string') : []
  if (!entries.length && !assumptions.length) return null
  return (
    <section className="adv-box" aria-label="Resumen del cálculo">
      <p className="adv-block-title">Resumen del cálculo</p>
      {entries.length > 0 && (
        <dl className="adv-summary">
          {entries.map(([k, v]) => (
            <div key={k}>
              <dt>{SUMMARY_LABELS[k]}</dt>
              <dd>{typeof v === 'number' ? v.toLocaleString('es-CL', { maximumFractionDigits: 2 }) : v}</dd>
            </div>
          ))}
        </dl>
      )}
      {assumptions.length > 0 && (
        <>
          <p className="adv-group__title">Supuestos</p>
          <ul className="adv-list adv-note">
            {assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function Specialists({ block }: { block: BlockOf<'specialists'> }) {
  const supporting = Array.isArray(block.supporting) ? block.supporting.filter((s) => s && typeof s.name === 'string') : []
  return (
    <p className="adv-specialists">
      <Icon name="medal" /> Te responde <strong>{block.primary.name}</strong>
      {supporting.length > 0 && <> con apoyo de {supporting.map((s) => s.name).join(', ')}</>}
      {block.template?.name && <> · {block.template.name}</>}
    </p>
  )
}

function Sources({ block }: { block: BlockOf<'sources'> }) {
  const items = block.items.filter((s) => s && typeof s.title === 'string')
  if (!items.length) return null
  return (
    <details className="adv-sources">
      <summary>Fuentes consultadas ({items.length})</summary>
      <ul>
        {items.map((s, i) => (
          // Solo texto: la fuente puede ser una URL, pero no se convierte en enlace.
          <li key={`${s.title}-${i}`}>
            {s.title}
            {typeof s.version === 'number' ? ` (v${s.version})` : ''}
            {typeof s.source === 'string' && s.source ? ` · ${s.source}` : ''}
          </li>
        ))}
      </ul>
    </details>
  )
}

function Palette({ block }: { block: BlockOf<'palette'> }) {
  const colors = block.colors.filter((c) => c && safeHex(c.hex))
  if (!colors.length) return null
  return (
    <section className="adv-box" aria-label="Paleta de colores sugerida">
      <p className="adv-block-title">Paleta{block.style ? ` · ${block.style}` : ''}</p>
      <ul className="adv-palette">
        {colors.map((c, i) => {
          const path = c.product ? productPath(c.product.sku) : undefined
          return (
            <li key={`${c.hex}-${i}`} className="adv-swatch">
              <span className="adv-swatch__chip" style={{ background: safeHex(c.hex) }} aria-hidden="true" />
              <span className="adv-swatch__body">
                <strong>{c.name || c.hex.toUpperCase()}</strong>
                <span className="adv-meta">
                  {c.role} · {c.hex.toUpperCase()}
                </span>
                {c.product && path && (
                  <Link to={path} className="adv-swatch__product">
                    {c.product.name}
                  </Link>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {block.note && <p className="adv-note">{block.note}</p>}
    </section>
  )
}

function ConfirmRequest({ block, interactive, onAnswer }: { block: BlockOf<'confirm_request'>; interactive: boolean; onAnswer: (t: string) => void }) {
  const [answered, setAnswered] = useState<'yes' | 'no' | null>(null)
  const summary = Array.isArray(block.summary) ? block.summary.filter((s) => typeof s === 'string') : []
  const title = block.action === 'create_return' ? 'Confirma tu solicitud de devolución' : 'Confirma tu reclamo'
  const answer = (yes: boolean) => {
    setAnswered(yes ? 'yes' : 'no')
    onAnswer((yes ? block.confirmMessage : block.cancelMessage).slice(0, 1000))
  }
  return (
    <section className="adv-box adv-confirm" aria-label={title}>
      <p className="adv-block-title">{title}</p>
      {summary.length > 0 && (
        <ul className="adv-list">
          {summary.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      )}
      {interactive && !answered ? (
        <div className="adv-confirm__actions">
          <button type="button" className="btn btn--primary btn--xs" onClick={() => answer(true)}>
            <Icon name="check" /> Confirmar
          </button>
          <button type="button" className="btn btn--ghost btn--xs" onClick={() => answer(false)}>
            Cancelar
          </button>
        </div>
      ) : answered ? (
        <p className="adv-note">{answered === 'yes' ? 'Confirmaste la solicitud.' : 'Cancelaste la solicitud.'}</p>
      ) : null}
    </section>
  )
}

/* ------------------------------------------------------------ entradas */

function SkipButton({ onAnswer }: { onAnswer: (t: string) => void }) {
  return (
    <button type="button" className="adv-chip adv-chip--muted" onClick={() => onAnswer('No sé')}>
      No sé / omitir
    </button>
  )
}

function OptionsInput({ block, onAnswer }: { block: BlockOf<'options'>; onAnswer: (t: string) => void }) {
  const [selected, setSelected] = useState<string[]>([])
  const options = block.options.filter((o) => o && typeof o.label === 'string')
  if (!block.multiple) {
    return (
      <div className="adv-chips" role="group" aria-label="Elige una opción">
        {options.map((o) => (
          <button key={o.value} type="button" className="adv-chip" onClick={() => onAnswer(o.label)}>
            {o.label}
          </button>
        ))}
        {block.allowSkip && <SkipButton onAnswer={onAnswer} />}
      </div>
    )
  }
  const toggle = (label: string) => setSelected((s) => (s.includes(label) ? s.filter((x) => x !== label) : [...s, label]))
  return (
    <div className="adv-chips" role="group" aria-label="Elige una o más opciones">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={selected.includes(o.label)} className={`adv-chip${selected.includes(o.label) ? ' is-on' : ''}`} onClick={() => toggle(o.label)}>
          {o.label}
        </button>
      ))}
      <button type="button" className="btn btn--primary btn--xs" disabled={!selected.length} onClick={() => onAnswer(selected.join(', '))}>
        Listo
      </button>
      {block.allowSkip && <SkipButton onAnswer={onAnswer} />}
    </div>
  )
}

const toNum = (v: string) => Number(v.replace(',', '.'))

function NumberInput({ block, onAnswer }: { block: BlockOf<'number_input'>; onAnswer: (t: string) => void }) {
  const id = useId()
  const [value, setValue] = useState('')
  const n = toNum(value)
  const valid =
    value !== '' && Number.isFinite(n) && (typeof block.min !== 'number' || n >= block.min) && (typeof block.max !== 'number' || n <= block.max)
  const range =
    typeof block.min === 'number' && typeof block.max === 'number' ? `entre ${block.min} y ${block.max}` : typeof block.min === 'number' ? `desde ${block.min}` : ''
  return (
    <form
      className="adv-inline"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onAnswer(block.unit ? `${value} ${block.unit}` : value)
      }}
    >
      <label htmlFor={id}>
        <span>
          Valor{block.unit ? ` (${block.unit})` : ''}
          {range ? ` · ${range}` : ''}
        </span>
        <input id={id} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value.slice(0, 12))} aria-invalid={value !== '' && !valid} />
      </label>
      <button type="submit" className="btn btn--primary btn--xs" disabled={!valid}>
        Enviar
      </button>
      {block.allowSkip && <SkipButton onAnswer={onAnswer} />}
    </form>
  )
}

function DimensionsInput({ block, onAnswer }: { block: BlockOf<'dimensions_input'>; onAnswer: (t: string) => void }) {
  const id = useId()
  const [dims, setDims] = useState({ largo: '', ancho: '', alto: '' })
  const [area, setArea] = useState('')
  const ok = (v: string) => v !== '' && toNum(v) > 0 && toNum(v) < 1000
  const complete = ok(dims.largo) && ok(dims.ancho) && ok(dims.alto)
  return (
    <div className="adv-dims">
      <form
        className="adv-inline"
        aria-label="Medidas del espacio"
        onSubmit={(e) => {
          e.preventDefault()
          if (complete) onAnswer(`${dims.largo} x ${dims.ancho} x ${dims.alto} m`)
        }}
      >
        {(['largo', 'ancho', 'alto'] as const).map((k) => (
          <label key={k} htmlFor={`${id}-${k}`}>
            <span>{k[0].toUpperCase() + k.slice(1)} (m)</span>
            <input id={`${id}-${k}`} inputMode="decimal" value={dims[k]} onChange={(e) => setDims((d) => ({ ...d, [k]: e.target.value.slice(0, 6) }))} />
          </label>
        ))}
        <button type="submit" className="btn btn--primary btn--xs" disabled={!complete}>
          Enviar
        </button>
      </form>
      {block.allowKnownArea && (
        <form
          className="adv-inline adv-inline--sub"
          onSubmit={(e) => {
            e.preventDefault()
            if (ok(area)) onAnswer(`${area} m2`)
          }}
        >
          <label htmlFor={`${id}-area`}>
            <span>¿Ya sabes los m²?</span>
            <input id={`${id}-area`} inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value.slice(0, 6))} />
          </label>
          <button type="submit" className="btn btn--ghost btn--xs" disabled={!ok(area)}>
            Usar m²
          </button>
        </form>
      )}
    </div>
  )
}

function CountsInput({ block, onAnswer }: { block: BlockOf<'counts_input'>; onAnswer: (t: string) => void }) {
  const variables = block.variables.filter((v) => v && typeof v.key === 'string' && typeof v.label === 'string')
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(variables.map((v) => [v.key, 1])))
  return (
    <div className="adv-counts">
      {variables.map((v) => (
        <div key={v.key} className="adv-counts__row">
          <span>{v.label}</span>
          <QuantityStepper size="sm" min={0} max={20} value={counts[v.key] ?? 0} onChange={(n) => setCounts((c) => ({ ...c, [v.key]: n }))} ariaLabel={v.label} />
        </div>
      ))}
      <div className="adv-chips">
        <button
          type="button"
          className="btn btn--primary btn--xs"
          onClick={() => onAnswer(variables.map((v) => `${counts[v.key] ?? 0} ${v.label.toLowerCase()}`).join(' y '))}
        >
          Enviar
        </button>
        {block.allowSkip && <SkipButton onAnswer={onAnswer} />}
      </div>
    </div>
  )
}
