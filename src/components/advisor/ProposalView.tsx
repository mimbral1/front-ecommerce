import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from '@/nav'
import { useApp } from '@/context/AppContext'
import { proposalFeedback, revalidateProposal, type Revalidation } from '@/api/advisor-chat.api'
import { formatCLP } from '@/utils/format'
import Icon from '../Icon'
import ProductImage from '../ProductImage'
import QuantityStepper from '../QuantityStepper'
import { priceOrNull, productPath, verificationFlags, type Proposal, type ProposalItem } from './advisor.types'
import { addableLines, Flags, PriceText, RevalidationNotice, Stock, toProduct, useAdvisorAddToCart } from './AdvisorProducts'

const GROUP_LABEL: Record<string, string> = {
  principal: 'Producto principal',
  instalacion: 'Para instalar',
  preparacion: 'Preparación',
  herramientas: 'Herramientas (si no las tienes)',
  consumibles: 'Consumibles',
  proteccion: 'Protección',
  opcional: 'Opcional',
}
const GROUP_ORDER = Object.keys(GROUP_LABEL)

/** Ítems agrupados en el orden de la propuesta (los sin grupo al final). */
function groupItems(items: ProposalItem[]): { group: string; items: ProposalItem[] }[] {
  const map = new Map<string, ProposalItem[]>()
  for (const it of items) {
    const g = it.group && GROUP_LABEL[it.group] ? it.group : ''
    map.set(g, [...(map.get(g) ?? []), it])
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a ? GROUP_ORDER.indexOf(a) : 99) - (b ? GROUP_ORDER.indexOf(b) : 99))
    .map(([group, list]) => ({ group, items: list }))
}

/** Un ítem sin cantidad verificada no se agrega solo: el cliente la indica. */
const needsValidation = (i: ProposalItem) => i.quantityBasis === 'requires_validation' || !(i.quantity > 0)

/**
 * Propuesta del asistente: alternativas (pestañas), ítems con SKU real,
 * cantidades editables, quitar/incluir y total. "Agregar al carro" revalida
 * precio y stock en el BFF; si algo cambió, el cliente confirma de nuevo. El
 * carro es el existente (CartContext → cart-service vía BFF).
 */
export default function ProposalView({ proposal }: { proposal: Proposal }) {
  const addToCart = useAdvisorAddToCart()
  const { mode } = useApp()
  const options = Array.isArray(proposal.options) ? proposal.options.filter((o) => o && Array.isArray(o.items)) : []
  const [tierIndex, setTierIndex] = useState(() => Math.max(0, options.findIndex((o) => o.tier === 'recomendada')))
  const option = options[tierIndex]
  const [qty, setQty] = useState<Record<string, number>>({})
  const [removed, setRemoved] = useState<Record<string, boolean>>({})
  const [check, setCheck] = useState<Revalidation | null>(null)
  const [state, setState] = useState<'idle' | 'checking' | 'added' | 'error'>('idle')
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  const lines = useMemo(
    () =>
      (option?.items ?? [])
        .filter((i) => !removed[i.sku])
        .map((i) => ({ item: i, quantity: qty[i.sku] ?? (needsValidation(i) ? 0 : i.quantity) }))
        .filter((l) => l.quantity > 0),
    [option, qty, removed],
  )

  if (!option) return null

  const selectTier = (i: number) => {
    setTierIndex(i)
    setCheck(null)
    setState('idle')
  }
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!delta) return
    e.preventDefault()
    const next = (i + delta + options.length) % options.length
    selectTier(next)
    tabRefs.current[next]?.focus()
  }

  /** Lo que realmente se puede agregar: con precio, con stock y venta verificada. */
  const selection = lines.filter(
    (l) => priceOrNull(l.item.unitPrice) !== null && l.item.availability !== 'out_of_stock' && !l.item.subjectToCommercialCheck && Number.isInteger(l.quantity) && l.quantity <= 999,
  )
  // Total de lo que efectivamente se agregaría, con los precios tal como llegaron.
  const total = selection.reduce((s, l) => s + (priceOrNull(l.item.unitPrice) ?? 0) * l.quantity, 0)
  const excluded = lines.length - selection.length

  const commit = (result: Revalidation) => {
    const ok = addableLines(result)
    addToCart(
      ok.map((l) => {
        const it = selection.find((s) => s.item.sku === l.sku)?.item
        return { product: toProduct({ sku: l.sku, name: l.name, brand: it?.brand, imageUrl: it?.imageUrl, unit: it?.unit }, l.unitPrice, l.availability), quantity: l.quantity }
      }),
    )
    setState('added')
    setCheck(null)
    const removedSkus = option.items.filter((i) => !ok.some((l) => l.sku === i.sku)).map((i) => i.sku)
    void proposalFeedback(proposal.id, true, removedSkus).catch(() => undefined)
  }

  const onAdd = async () => {
    if (!selection.length) return
    if (check) {
      commit(check)
      return
    }
    setState('checking')
    try {
      const result = await revalidateProposal(proposal.id, selection.map((l) => ({ sku: l.item.sku, quantity: l.quantity })))
      if (result.requiresConfirmation) {
        setCheck(result)
        setState('idle')
        return
      }
      commit(result)
    } catch {
      setState('error')
    }
  }

  const warnings = Array.isArray(proposal.warnings) ? proposal.warnings.filter((w) => typeof w === 'string') : []
  const gaps = Array.isArray(proposal.gaps) ? proposal.gaps : []
  const panelId = `adv-prop-${proposal.id.replace(/[^A-Za-z0-9_-]/g, '')}`

  return (
    <section className="adv-box adv-proposal" aria-label="Propuesta de materiales">
      <p className="adv-block-title">Tu propuesta</p>
      {options.length > 1 && (
        <div className="adv-tabs" role="tablist" aria-label="Alternativas">
          {options.map((o, i) => (
            <button
              key={o.tier}
              ref={(el) => { tabRefs.current[i] = el }}
              type="button"
              role="tab"
              id={`${panelId}-tab-${i}`}
              aria-selected={i === tierIndex}
              aria-controls={panelId}
              tabIndex={i === tierIndex ? 0 : -1}
              className={i === tierIndex ? 'is-on' : ''}
              onClick={() => selectTier(i)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {o.label}
              <small>{priceOrNull(o.total) !== null ? `${formatCLP(o.total)}${o.totalComplete ? '' : ' (parcial)'}` : 'Sin total'}</small>
            </button>
          ))}
        </div>
      )}

      <div id={panelId} role={options.length > 1 ? 'tabpanel' : undefined} aria-labelledby={options.length > 1 ? `${panelId}-tab-${tierIndex}` : undefined}>
        {groupItems(option.items).map(({ group, items }) => (
          <div key={`${option.tier}-${group}`} className="adv-group">
            {group && <p className="adv-group__title">{GROUP_LABEL[group]}</p>}
            <ul className="adv-items">
              {items.map((item) => {
                const off = removed[item.sku]
                const path = productPath(item.sku)
                const pendingQty = needsValidation(item) && qty[item.sku] === undefined
                const price = priceOrNull(item.unitPrice)
                const product = toProduct(item, price, item.availability)
                return (
                  <li key={`${item.sku}-${item.ruleCode ?? ''}`} className={`adv-item${off ? ' is-off' : ''}`}>
                    <div className="adv-item__img">
                      <ProductImage product={product} />
                    </div>
                    <div className="adv-item__body">
                      <div className="adv-item__top">
                        {path ? <Link to={path}>{item.name}</Link> : <strong>{item.name}</strong>}
                        {(item.necessity === 'optional' || item.itemClass === 'opcional') && <span className="adv-tag">Opcional</span>}
                      </div>
                      <span className="adv-meta">
                        SKU {item.sku}
                        {item.label ? ` · ${item.label}` : ''} · <Stock availability={item.availability} />
                      </span>
                      <Flags flags={verificationFlags(item)} />
                      {(item.justification || item.calculation) && (
                        <details>
                          <summary>¿Por qué?</summary>
                          {item.justification && <p>{item.justification}</p>}
                          {item.calculation && <p>Cálculo: {item.calculation}</p>}
                        </details>
                      )}
                      <div className="adv-item__buy">
                        <QuantityStepper
                          size="sm"
                          min={0}
                          max={Math.min(typeof item.availableUnits === 'number' && item.availableUnits > 0 ? item.availableUnits : 999, 999)}
                          value={qty[item.sku] ?? (needsValidation(item) ? 0 : item.quantity)}
                          onChange={(n) => setQty((q) => ({ ...q, [item.sku]: n }))}
                          ariaLabel={`Cantidad de ${item.name}`}
                        />
                        <PriceText price={price} suffix={item.unit ? `c/${item.unit}` : 'c/u'} />
                        <button
                          type="button"
                          className="adv-link"
                          aria-pressed={!!off}
                          aria-label={`${off ? 'Incluir' : 'Quitar'} ${item.name}`}
                          onClick={() => setRemoved((r) => ({ ...r, [item.sku]: !off }))}
                        >
                          {off ? 'Incluir' : 'Quitar'}
                        </button>
                      </div>
                      {pendingQty && <p className="adv-note">Indica la cantidad si lo quieres: no la pude calcular con datos verificados.</p>}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>

      {warnings.length > 0 && (
        <ul className="adv-note adv-list">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      {gaps.length > 0 && <p className="adv-note">Algunos productos no tienen toda la información técnica, precio o stock confirmados; no los incluí o están marcados.</p>}

      <div className="adv-total">
        <span>Total a agregar</span>
        <strong>{formatCLP(total)}</strong>
      </div>
      {excluded > 0 && (
        <p className="adv-note">
          {excluded === 1 ? '1 producto no se agrega' : `${excluded} productos no se agregan`} (sin precio, sin stock o sujeto a consulta comercial).
        </p>
      )}
      {typeof option.totalRequired === 'number' && option.totalRequired !== option.total && (
        <p className="adv-note">Solo lo indispensable: {formatCLP(option.totalRequired)}</p>
      )}
      {option.withinBudget === false && <p className="adv-note">Esta alternativa supera el presupuesto que indicaste.</p>}

      {check && <RevalidationNotice check={check} />}

      {state !== 'added' && (
        <button type="button" className="btn btn--primary btn--block" disabled={state === 'checking' || !selection.length} onClick={() => void onAdd()}>
          <Icon name="cart" />{' '}
          {state === 'checking' ? 'Revisando precio y stock…' : check ? 'Confirmar y agregar' : mode === 'b2b' ? 'Agregar a la orden' : 'Agregar al carro'}
        </button>
      )}
      {state === 'added' && (
        <p className="adv-ok" role="status">
          <Icon name="check" /> Listo, agregué los productos a tu carro. <Link to="/carro">Revisar carro</Link>
        </p>
      )}
      {state === 'error' && (
        <p className="adv-note adv-note--error" role="alert">
          No pude confirmar precio y stock ahora. Intenta de nuevo en un momento.
        </p>
      )}
    </section>
  )
}
