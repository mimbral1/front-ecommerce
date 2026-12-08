/**
 * Payload estructurado del asistente (`metadata.advisor`, versión 1).
 *
 * Espejo del contrato de chatbot-service
 * (`chatbot-service/src/modules/project-advisor/advisor.types.ts`). Es DATO,
 * no HTML: cada bloque se dibuja con un componente propio del front y todo
 * texto se renderiza como texto (React lo escapa). Los tipos de bloque
 * desconocidos se ignoran (evolución aditiva del backend).
 */
export type Availability = 'available' | 'out_of_stock' | 'unknown'

export type QuantityBasis = 'calculated' | 'declared' | 'reference_estimate' | 'fixed' | 'requires_validation'

export interface ProposalItem {
  materialKey: string
  label: string
  sku: string
  name: string
  imageUrl?: string
  brand?: string
  quantity: number
  unit: string
  unitPrice: number | null
  subtotal: number | null
  availability: Availability
  availableUnits?: number | null
  necessity: 'required' | 'optional'
  justification: string
  group?: 'principal' | 'instalacion' | 'preparacion' | 'herramientas' | 'consumibles' | 'proteccion' | 'opcional'
  itemClass?: 'indispensable' | 'complementario' | 'opcional' | 'herramienta_posible'
  url?: string
  quantityBasis?: QuantityBasis
  calculation?: string
  compatibility?: 'ok' | 'unknown'
  subjectToCommercialCheck?: boolean
  ruleCode?: string
  inCart?: number
}

export interface ProposalOption {
  tier: 'economica' | 'recomendada' | 'superior' | 'unica'
  label: string
  items: ProposalItem[]
  total: number
  totalRequired?: number
  totalComplete: boolean
  withinBudget: boolean | null
}

export interface DataGap {
  type: string
  materialKey: string
  sku?: string
  attribute?: string
  detail: string
}

export interface Proposal {
  id: string
  projectSessionId?: string
  projectCode: string
  summary: Record<string, number | string>
  assumptions: string[]
  warnings: string[]
  options: ProposalOption[]
  gaps: DataGap[]
}

/** Ficha real (búsqueda/precio/stock del ecommerce; nunca inventada). */
export interface ProductCardData {
  sku: string
  name: string
  brand?: string
  imageUrl?: string
  url?: string
  price: number | null
  listPrice?: number | null
  availability: Availability
  format?: string
  reason?: string
  role?: string
  recommendedQuantity?: number
  quantityBasis?: QuantityBasis
  subtotal?: number | null
  compatibility?: 'ok' | 'unknown'
  subjectToCommercialCheck?: boolean
  promotions?: string[]
}

export interface OrderStatusView {
  orderNumber: string
  createdAt: string | null
  status: { code: string; label: string; description?: string }
  needsAttention: boolean
  shipments: {
    shipmentCode: string
    deliveryType: 'DESPACHO' | 'RETIRO' | string
    status: { code: string; label: string }
    deliveryDate: string | null
    carrier: string | null
    trackingNumber: string | null
    trackingUrl: string | null
    pickupStoreId: string | null
  }[]
}

export type CartActionItem = { sku: string; quantity: number; name: string; unitPrice: number | null }

export type AdvisorBlock =
  | { type: 'text'; text: string }
  | { type: 'options'; variable: string; multiple: boolean; options: { value: string; label: string }[]; allowSkip: boolean }
  | { type: 'number_input'; variable: string; unit?: string; min?: number; max?: number; allowSkip: boolean }
  | { type: 'dimensions_input'; variables: string[]; unit: 'm'; allowKnownArea: boolean }
  | { type: 'counts_input'; variables: { key: string; label: string }[]; allowSkip: boolean }
  | { type: 'warning'; code: string; text: string }
  | { type: 'materials_summary'; summary: Record<string, number | string>; assumptions: string[] }
  | { type: 'proposal'; proposal: Proposal }
  | { type: 'human_handoff'; reason: string }
  | { type: 'product_cards'; title?: string; products: ProductCardData[] }
  | { type: 'comparison'; title?: string; attributes: string[]; products: (ProductCardData & { values: Record<string, string> })[] }
  | { type: 'quick_replies'; replies: { label: string; message: string }[] }
  /** Legacy: el front consulta los pedidos con la sesión del cliente. */
  | { type: 'order_lookup'; scope: 'customer_session' | 'sign_in_required'; orderNumber?: string; view: 'status' | 'tracking' }
  | { type: 'specialists'; primary: { code: string; name: string }; supporting: { code: string; name: string }[]; template?: { code: string; name: string } }
  | { type: 'sources'; items: { title: string; version: number; source: string | null }[] }
  | {
      type: 'palette'
      style?: string
      colors: { role: string; hex: string; name?: string; product?: { sku: string; name: string; deltaE: number } }[]
      note: string
    }
  | { type: 'cart_action'; action: 'add_items'; items: CartActionItem[]; revalidatedAt: string; skipped: { sku: string; reason: string }[] }
  | { type: 'order_status'; orders: OrderStatusView[]; checkedAt: string }
  | { type: 'case_status'; kind: 'claim' | 'return'; caseId: string; status: string; label: string; orderNumber?: string; nextSteps: string[] }
  | { type: 'confirm_request'; action: 'create_claim' | 'create_return'; summary: string[]; confirmMessage: string; cancelMessage: string }

export type BlockOf<T extends AdvisorBlock['type']> = Extract<AdvisorBlock, { type: T }>

export interface AdvisorPayload {
  version: number
  projectCode: string
  projectSessionId: string
  status: string
  questionId?: string
  blocks: AdvisorBlock[]
}

/* ------------------------------------------------------------ saneamiento */

type Raw = Record<string, unknown>
const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isArr = Array.isArray

/**
 * Forma mínima de cada tipo conocido. Un bloque que no la cumple se descarta
 * (mejor no mostrar nada que romper el panel con un dato inesperado).
 */
const SHAPES: Record<AdvisorBlock['type'], (b: Raw) => boolean> = {
  text: (b) => isStr(b.text),
  options: (b) => isArr(b.options),
  number_input: (b) => isStr(b.variable),
  dimensions_input: () => true,
  counts_input: (b) => isArr(b.variables),
  warning: (b) => isStr(b.text),
  materials_summary: (b) => isObj(b.summary),
  proposal: (b) => isObj(b.proposal) && isStr(b.proposal.id) && isArr(b.proposal.options),
  human_handoff: () => true,
  product_cards: (b) => isArr(b.products),
  comparison: (b) => isArr(b.products),
  quick_replies: (b) => isArr(b.replies),
  order_lookup: (b) => b.scope === 'customer_session' || b.scope === 'sign_in_required',
  specialists: (b) => isObj(b.primary) && isStr(b.primary.name),
  sources: (b) => isArr(b.items),
  palette: (b) => isArr(b.colors),
  cart_action: (b) => b.action === 'add_items' && isArr(b.items),
  order_status: (b) => isArr(b.orders),
  case_status: (b) => isStr(b.caseId) && isStr(b.label),
  confirm_request: (b) => isStr(b.confirmMessage) && isStr(b.cancelMessage),
}

/** Bloques renderizables: solo versión 1 y tipos conocidos con su forma mínima. */
export function safeBlocks(payload: unknown): AdvisorBlock[] {
  if (!isObj(payload) || payload.version !== 1 || !isArr(payload.blocks)) return []
  return payload.blocks.filter((b): b is AdvisorBlock => {
    if (!isObj(b) || !isStr(b.type)) return false
    const check = SHAPES[b.type as AdvisorBlock['type']]
    return Boolean(check && check(b))
  })
}

/** Id de la propuesta incluida en un payload (para revalidar un cart_action). */
export function proposalIdOf(blocks: AdvisorBlock[]): string | undefined {
  for (const b of blocks) if (b.type === 'proposal') return b.proposal.id
  return undefined
}

/**
 * Imágenes: https, o del mismo origen que la página. Nunca javascript:, data:,
 * blob: ni http de terceros (contenido mixto / rastreo).
 */
export function safeImageUrl(url: unknown): string | undefined {
  if (!isStr(url) || !url) return undefined
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://invalid.local'
    const u = new URL(url, base)
    if (u.protocol === 'https:') return u.toString()
    if (typeof window !== 'undefined' && u.origin === window.location.origin) return u.toString()
    return undefined
  } catch {
    return undefined
  }
}

/** Enlaces externos (seguimiento del courier): solo https absolutos. */
export function safeExternalUrl(url: unknown): string | undefined {
  if (!isStr(url) || !url) return undefined
  try {
    const u = new URL(url)
    return u.protocol === 'https:' ? u.toString() : undefined
  } catch {
    return undefined
  }
}

/** Color hex de la paleta: solo #rgb / #rrggbb (va a un style inline). */
export function safeHex(hex: unknown): string | undefined {
  return isStr(hex) && /^#(?:[0-9a-fA-F]{3}){1,2}$/.test(hex) ? hex : undefined
}

/** Número finito (o null). Protege formatCLP de NaN/strings. */
export function priceOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** Marcas de lo NO verificado: se muestran tal cual al cliente. */
export function verificationFlags(it: {
  quantityBasis?: string
  compatibility?: string
  subjectToCommercialCheck?: boolean
  inCart?: number
}): string[] {
  const out: string[] = []
  if (it.quantityBasis === 'requires_validation') out.push('Cantidad por confirmar')
  if (it.quantityBasis === 'reference_estimate') out.push('Cantidad estimada')
  if (it.compatibility === 'unknown') out.push('Compatibilidad por confirmar')
  if (it.subjectToCommercialCheck) out.push('Sujeto a consulta comercial')
  if (typeof it.inCart === 'number' && it.inCart > 0) out.push(`Ya tienes ${it.inCart} en el carro`)
  return out
}

/** SKU con forma válida (mismo patrón que los DTO del BFF). */
export const isSku = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9._-]{1,60}$/.test(v)

/** Ruta interna de la ficha: la misma que usan ProductCard/CompareTable (`/producto/:sku`). */
export const productPath = (sku: string): string | undefined => (isSku(sku) ? `/producto/${encodeURIComponent(sku)}` : undefined)

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  available: 'Con stock',
  out_of_stock: 'Sin stock',
  unknown: 'Stock por confirmar',
}

export const availabilityLabel = (a: unknown): string => AVAILABILITY_LABEL[(a as Availability) in AVAILABILITY_LABEL ? (a as Availability) : 'unknown']

/* ---------------------------------------------------------- contexto página */

/**
 * Página desde la que escribe el cliente (DTO `PageContextDto` del BFF). Solo
 * dice qué está mirando: nunca identidad, tenant ni precios. Las líneas del
 * carro se envían solo si el cliente lo permite.
 */
export interface PageContext {
  type: 'home' | 'category' | 'search' | 'product' | 'cart' | 'other'
  sku?: string
  category?: string
  query?: string
  cartItems?: { sku: string; quantity: number }[]
}

export function buildPageContext(
  pathname: string,
  search: string,
  cartLines: { productId: string; qty: number }[] = [],
  shareCart = false,
): PageContext {
  const seg = pathname.split('/').filter(Boolean)
  const decode = (v: string) => {
    try {
      return decodeURIComponent(v)
    } catch {
      return v
    }
  }
  let ctx: PageContext
  if (seg[0] === 'producto' && seg.length >= 2) {
    const sku = decode(seg[seg.length - 1])
    ctx = isSku(sku) ? { type: 'product', sku } : { type: 'product' }
  } else if (seg[0] === 'categoria' && seg[1]) {
    ctx = { type: 'category', category: decode(seg[1]).replace(/[<>{}]/g, '').slice(0, 80) }
  } else if (seg[0] === 'buscar') {
    const q = new URLSearchParams(search).get('q')?.trim()
    ctx = q ? { type: 'search', query: q.replace(/[<>{}]/g, '').slice(0, 120) } : { type: 'search' }
  } else if (seg[0] === 'carro') {
    ctx = { type: 'cart' }
  } else {
    ctx = { type: seg.length === 0 ? 'home' : 'other' }
  }
  if (shareCart) {
    const items = cartLines
      .filter((l) => isSku(l.productId) && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 999)
      .slice(0, 50)
      .map((l) => ({ sku: l.productId, quantity: l.qty }))
    if (items.length) ctx.cartItems = items
  }
  return ctx
}
