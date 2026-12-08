import { useState } from 'react'
import { Link } from '@/nav'
import { useCart } from '@/context/CartContext'
import { useApp } from '@/context/AppContext'
import { getRegisteredProduct, registerProducts } from '@/api/registry'
import { revalidateProposal, type Revalidation } from '@/api/advisor-chat.api'
import { formatCLP } from '@/utils/format'
import type { Product } from '@/types'
import Icon from '../Icon'
import ProductImage from '../ProductImage'
import QuantityStepper from '../QuantityStepper'
import {
  availabilityLabel,
  isSku,
  priceOrNull,
  productPath,
  safeImageUrl,
  verificationFlags,
  type Availability,
  type BlockOf,
  type CartActionItem,
  type ProductCardData,
} from './advisor.types'

const IVA = 1.19

/** Mismo criterio que `api/adapters.ts` (stockFrom) para el nivel de stock del front. */
const stockFor = (a: Availability | undefined) => (a === 'out_of_stock' ? 0 : a === 'available' ? 50 : 10)

/**
 * Producto mínimo para el tipo `Product` del front: lo usan ProductImage
 * (imagen real) y el registro de productos vivos (para que el carro y el
 * Toast resuelvan el SKU). Precio TAL CUAL llegó: lista tachada solo si el
 * backend la mandó mayor que el precio vigente.
 */
export function toProduct(
  p: { sku: string; name: string; brand?: string; imageUrl?: string; unit?: string; listPrice?: number | null },
  unitPrice: number | null,
  availability?: Availability,
): Product {
  const list = priceOrNull(p.listPrice)
  const hasOffer = unitPrice !== null && list !== null && list > unitPrice
  return {
    id: p.sku,
    sku: p.sku,
    name: p.name,
    brand: p.brand ?? '',
    categoryId: '',
    retailPrice: hasOffer ? (list as number) : unitPrice ?? 0,
    retailOffer: hasOffer ? (unitPrice as number) : undefined,
    b2bNet: Math.round((unitPrice ?? 0) / IVA),
    unit: p.unit ?? 'un',
    imageUrl: safeImageUrl(p.imageUrl),
    rating: 0,
    reviews: 0,
    stock: stockFor(availability),
    stockByWarehouse: {},
    description: '',
    specs: {},
    priceUnavailable: unitPrice === null,
  }
}

/**
 * Agrega al carro EXISTENTE (CartContext → espejo a cart-service vía BFF). El
 * producto se registra antes para que el carro y el Toast lo resuelvan por
 * SKU; si ya estaba registrado (vino del catálogo) se respeta esa ficha.
 */
export function useAdvisorAddToCart() {
  const { add } = useCart()
  return (lines: { product: Product; quantity: number }[]) => {
    const fresh = lines.filter((l) => !getRegisteredProduct(l.product.id)).map((l) => l.product)
    if (fresh.length) registerProducts(fresh)
    for (const l of lines) add(l.product.id, l.quantity)
  }
}

export function PriceText({ price, listPrice, suffix }: { price: number | null; listPrice?: number | null; suffix?: string }) {
  if (price === null) return <span className="adv-price adv-price--na">Precio no disponible</span>
  const list = priceOrNull(listPrice)
  return (
    <span className="adv-price">
      {list !== null && list > price && <s className="adv-price__list">{formatCLP(list)}</s>}
      <strong>{formatCLP(price)}</strong>
      {suffix && <small> {suffix}</small>}
    </span>
  )
}

export function Stock({ availability }: { availability: unknown }) {
  const a = (['available', 'out_of_stock', 'unknown'] as const).includes(availability as Availability) ? (availability as Availability) : 'unknown'
  return <span className={`adv-stock adv-stock--${a}`}>{availabilityLabel(a)}</span>
}

export function Flags({ flags }: { flags: string[] }) {
  if (!flags.length) return null
  return (
    <div className="adv-flags">
      {flags.map((f) => (
        <span key={f} className="adv-tag">
          {f}
        </span>
      ))}
    </div>
  )
}

/** Se puede agregar directo solo con precio vigente, stock y venta verificada. */
const canAdd = (p: ProductCardData) => priceOrNull(p.price) !== null && p.availability !== 'out_of_stock' && !p.subjectToCommercialCheck

function ProductCardMini({ product, interactive }: { product: ProductCardData; interactive: boolean }) {
  const addToCart = useAdvisorAddToCart()
  const { mode } = useApp()
  const price = priceOrNull(product.price)
  const recommended =
    typeof product.recommendedQuantity === 'number' && product.recommendedQuantity > 0 && product.quantityBasis !== 'requires_validation'
      ? Math.min(Math.round(product.recommendedQuantity), 999)
      : 1
  const [qty, setQty] = useState(recommended)
  const [added, setAdded] = useState(false)
  const path = productPath(product.sku)
  const asProduct = toProduct(product, price, product.availability)
  const onAdd = () => {
    if (!canAdd(product)) return
    addToCart([{ product: asProduct, quantity: qty }])
    setAdded(true)
  }
  return (
    <li className="adv-pcard">
      {path ? (
        <Link to={path} className="adv-pcard__media" tabIndex={-1} aria-hidden="true">
          <ProductImage product={asProduct} className="adv-pcard__img" />
        </Link>
      ) : (
        <div className="adv-pcard__media">
          <ProductImage product={asProduct} className="adv-pcard__img" />
        </div>
      )}
      <div className="adv-pcard__body">
        {product.brand && <span className="adv-pcard__brand">{product.brand}</span>}
        {path ? (
          <Link to={path} className="adv-pcard__name">
            {product.name}
          </Link>
        ) : (
          <strong className="adv-pcard__name">{product.name}</strong>
        )}
        <span className="adv-meta">
          SKU {product.sku}
          {product.format ? ` · ${product.format}` : ''} · <Stock availability={product.availability} />
        </span>
        {product.reason && <p className="adv-pcard__reason">{product.reason}</p>}
        {Array.isArray(product.promotions) && product.promotions.length > 0 && (
          <span className="adv-pcard__promo">
            <Icon name="percent" /> {product.promotions.slice(0, 2).map(String).join(' · ')}
          </span>
        )}
        <Flags flags={verificationFlags(product)} />
        <PriceText price={price} listPrice={product.listPrice} />
        {interactive && canAdd(product) && (
          <div className="adv-pcard__buy">
            <QuantityStepper size="sm" min={1} max={999} value={qty} onChange={setQty} ariaLabel={`Cantidad de ${product.name}`} />
            <button type="button" className="btn btn--primary btn--xs" disabled={added} onClick={onAdd}>
              <Icon name={added ? 'check' : 'cart'} /> {added ? 'Agregado' : mode === 'b2b' ? 'Agregar a la orden' : 'Agregar al carro'}
            </button>
          </div>
        )}
      </div>
    </li>
  )
}

export function ProductCards({ block, interactive }: { block: BlockOf<'product_cards'>; interactive: boolean }) {
  const products = block.products.filter((p) => p && isSku(p.sku) && typeof p.name === 'string')
  if (!products.length) return null
  return (
    <section className="adv-pcards" aria-label={block.title ?? 'Productos sugeridos'}>
      {block.title && <p className="adv-block-title">{block.title}</p>}
      <ul>
        {products.map((p) => (
          <ProductCardMini key={p.sku} product={p} interactive={interactive} />
        ))}
      </ul>
    </section>
  )
}

export function Comparison({ block }: { block: BlockOf<'comparison'> }) {
  const products = block.products.filter((p) => p && isSku(p.sku))
  const attributes = Array.isArray(block.attributes) ? block.attributes.map(String) : []
  if (products.length < 2) return null
  return (
    <section className="adv-compare" aria-label={block.title ?? 'Comparación'}>
      {block.title && <p className="adv-block-title">{block.title}</p>}
      <div className="adv-compare__scroll" tabIndex={0} aria-label="Tabla comparativa (desliza para ver más)">
        <table>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Atributo</span>
              </th>
              {products.map((p) => {
                const path = productPath(p.sku)
                return (
                  <th key={p.sku} scope="col">
                    {path ? <Link to={path}>{p.name}</Link> : p.name}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Precio</th>
              {products.map((p) => (
                <td key={p.sku}>
                  <PriceText price={priceOrNull(p.price)} listPrice={p.listPrice} />
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">Stock</th>
              {products.map((p) => (
                <td key={p.sku}>
                  <Stock availability={p.availability} />
                </td>
              ))}
            </tr>
            {attributes.map((a) => (
              <tr key={a}>
                <th scope="row">{a}</th>
                {products.map((p) => (
                  <td key={p.sku}>{p.values && p.values[a] != null ? String(p.values[a]) : '—'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function QuickReplies({ block, onAnswer }: { block: BlockOf<'quick_replies'>; onAnswer: (t: string) => void }) {
  const replies = block.replies.filter((r) => r && typeof r.message === 'string' && r.message.trim())
  if (!replies.length) return null
  return (
    <div className="adv-chips" role="group" aria-label="Respuestas sugeridas">
      {replies.slice(0, 6).map((r) => (
        <button key={r.message} type="button" className="adv-chip" onClick={() => onAnswer(r.message.slice(0, 300))}>
          {String(r.label || r.message)}
        </button>
      ))}
    </div>
  )
}

/** Advertencia de revalidación: qué cambió en precio/stock antes de agregar. */
export function RevalidationNotice({ check }: { check: Revalidation }) {
  const changed = check.lines.filter((l) => l.priceChanged || !l.ok)
  return (
    <div className="adv-warning" role="alert">
      <Icon name="bell" />
      <div>
        <p>Revisamos precio y stock en este momento:</p>
        <ul>
          {changed.map((l) => (
            <li key={l.sku}>
              {l.name}:{' '}
              {l.priceChanged && l.unitPrice !== null && `precio ahora ${formatCLP(l.unitPrice)} (antes ${l.previousUnitPrice !== null ? formatCLP(l.previousUnitPrice) : 'sin precio'})`}
              {l.issue === 'OUT_OF_STOCK' && 'sin stock, no se agregará'}
              {l.issue === 'INSUFFICIENT_STOCK' && `solo hay ${l.availableUnits ?? 0} disponibles, no se agregará`}
              {l.issue === 'PRICE_UNKNOWN' && 'sin precio vigente, no se agregará'}
            </li>
          ))}
        </ul>
        <p>
          Total actualizado: <strong>{formatCLP(check.total)}</strong>
        </p>
      </div>
    </div>
  )
}

/** Líneas revalidadas que sí se pueden agregar (precio conocido y stock ok). */
export function addableLines(check: Revalidation) {
  return check.lines.filter((l) => l.ok && l.unitPrice !== null)
}

/**
 * Líneas listas para el carro EXISTENTE. Nada se agrega hasta que el cliente
 * hace clic. Si hay una propuesta en la conversación, primero se revalida
 * precio y stock con `/chat/proposals/revalidate` (el BFF solo acepta SKUs de
 * esa propuesta); si algo cambió, el cliente confirma otra vez.
 */
export function CartAction({ block, interactive, proposalId }: { block: BlockOf<'cart_action'>; interactive: boolean; proposalId?: string }) {
  const addToCart = useAdvisorAddToCart()
  const { mode } = useApp()
  const [state, setState] = useState<'idle' | 'checking' | 'added' | 'error'>('idle')
  const [check, setCheck] = useState<Revalidation | null>(null)
  const items: CartActionItem[] = block.items.filter(
    (i) => i && isSku(i.sku) && Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= 999 && priceOrNull(i.unitPrice) !== null,
  )
  const skipped = Array.isArray(block.skipped) ? block.skipped : []
  const total = items.reduce((s, i) => s + (i.unitPrice ?? 0) * i.quantity, 0)
  const revisedAt = block.revalidatedAt && !Number.isNaN(new Date(block.revalidatedAt).getTime()) ? new Date(block.revalidatedAt) : null

  const commit = (lines: { sku: string; name: string; quantity: number; unitPrice: number }[]) => {
    addToCart(lines.map((l) => ({ product: toProduct(l, l.unitPrice, 'available'), quantity: l.quantity })))
    setState('added')
    setCheck(null)
  }

  const onAdd = async () => {
    if (!items.length) return
    if (check) {
      commit(addableLines(check).map((l) => ({ sku: l.sku, name: l.name, quantity: l.quantity, unitPrice: l.unitPrice as number })))
      return
    }
    if (!proposalId) {
      // Sin propuesta asociada: el asistente ya revalidó al generar el bloque (revalidatedAt).
      commit(items.map((i) => ({ sku: i.sku, name: i.name, quantity: i.quantity, unitPrice: i.unitPrice as number })))
      return
    }
    setState('checking')
    try {
      const result = await revalidateProposal(proposalId, items.map((i) => ({ sku: i.sku, quantity: i.quantity })))
      if (result.requiresConfirmation) {
        setCheck(result)
        setState('idle')
        return
      }
      commit(addableLines(result).map((l) => ({ sku: l.sku, name: l.name, quantity: l.quantity, unitPrice: l.unitPrice as number })))
    } catch {
      setState('error')
    }
  }

  return (
    <section className="adv-box" aria-label="Agregar al carro">
      <p className="adv-block-title">Listo para tu carro</p>
      <ul className="adv-cartlines">
        {items.map((i) => (
          <li key={i.sku}>
            <span>
              {i.quantity} × {productPath(i.sku) ? <Link to={productPath(i.sku) as string}>{i.name}</Link> : i.name}
            </span>
            <span>{formatCLP((i.unitPrice ?? 0) * i.quantity)}</span>
          </li>
        ))}
      </ul>
      {skipped.length > 0 && <p className="adv-note">No se agregan: {skipped.map((s) => `${String(s.sku)} (${String(s.reason)})`).join(', ')}.</p>}
      <div className="adv-total">
        <span>Total</span>
        <strong>{formatCLP(total)}</strong>
      </div>
      {revisedAt && (
        <p className="adv-note">
          Precio y stock revisados a las {revisedAt.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false })}. El carro recalcula el total final.
        </p>
      )}
      {check && <RevalidationNotice check={check} />}
      {interactive && state !== 'added' && items.length > 0 && (
        <button type="button" className="btn btn--primary btn--block" disabled={state === 'checking'} onClick={() => void onAdd()}>
          <Icon name="cart" />{' '}
          {state === 'checking'
            ? 'Revisando precio y stock…'
            : check
              ? 'Confirmar y agregar'
              : `Agregar ${items.length} ${items.length === 1 ? 'producto' : 'productos'} ${mode === 'b2b' ? 'a la orden' : 'al carro'}`}
        </button>
      )}
      {state === 'added' && (
        <p className="adv-ok" role="status">
          <Icon name="check" /> Listo, los agregué a tu carro. <Link to="/carro">Ver carro</Link>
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
