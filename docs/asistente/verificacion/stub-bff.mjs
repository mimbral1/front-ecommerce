#!/usr/bin/env node
/**
 * STUB DEL BFF — SOLO PARA VERIFICACIÓN LOCAL DEL WIDGET. NO ES UN SERVICIO REAL.
 *
 * Imita el contrato de web-bff-service `/api/web-bff/chat/*` (leído del código:
 * web-bff-service/src/modules/advisor-chat) con respuestas representativas que
 * cubren TODOS los tipos de bloque de chatbot-service (advisor.types.ts), más
 * un carro mínimo (`/cart`) para observar que "Agregar al carro" llama a la
 * API real del carro del front. Los datos (SKUs, precios, pedidos) son
 * inventados para la prueba y así se rotulan en la evidencia.
 *
 * Comportamiento emulado del BFF real:
 *  - sobre { success, data } / { success:false, code, message, statusCode }
 *  - token de chat ligado al dueño (Bearer JWT `sub` o x-session-id) → 401 si no calza
 *  - GET /chat/messages?after=ISO devuelve solo mensajes posteriores (máx. 50)
 *  - respuesta del bot ASÍNCRONA (aparece ~1,5 s después del POST, como el outbox)
 *  - 429 si el texto contiene "#429"; sin respuesta si contiene "#lento"
 *  - revalidate: solo SKUs de la propuesta (400 si no), cambia el precio de un SKU
 *
 * Uso: node stub-bff.mjs [puerto=3080]   (el proxy de vite apunta a localhost:3080)
 * Endpoints de control: GET /__stub/log, POST /__stub/expire-tokens, GET /__stub/img/:name.svg
 */
import http from 'node:http'
import { randomBytes } from 'node:crypto'

const PORT = Number(process.argv[2] ?? process.env.PORT ?? 3080)
const PREFIX = '/api/web-bff'
const BOT_DELAY_MS = Number(process.env.STUB_BOT_DELAY_MS ?? 1500)

const log = []
const sessions = new Map() // token -> { owner, sk, messages[], status, revoked }
const carts = new Map()

const now = () => new Date().toISOString()
const id = (p) => `${p}_${randomBytes(6).toString('hex')}`
const img = (name) => `${PREFIX}/__stub/img/${name}.svg`

/* ----------------------------------------------------------- catálogo stub */
const P = {
  pintura: { sku: 'STUB-PINT-001', name: 'Pintura látex interior blanco 1 galón', brand: 'Marca Demo', imageUrl: img('pintura'), price: 15990, listPrice: 18990, availability: 'available' },
  pinturaEco: { sku: 'STUB-PINT-002', name: 'Pintura látex económica blanco 1 galón', brand: 'Marca Demo', imageUrl: img('pintura2'), price: 11490, listPrice: null, availability: 'available' },
  pinturaPremium: { sku: 'STUB-PINT-003', name: 'Pintura premium lavable blanco 1 galón', brand: 'Marca Demo', imageUrl: img('pintura3'), price: 24990, listPrice: null, availability: 'unknown' },
  rodillo: { sku: 'STUB-ROD-010', name: 'Rodillo antigota 23 cm', brand: 'Marca Demo', imageUrl: img('rodillo'), price: 4990, listPrice: null, availability: 'available' },
  cinta: { sku: 'STUB-CIN-020', name: 'Cinta de enmascarar 48 mm x 40 m', brand: 'Marca Demo', imageUrl: img('cinta'), price: 2490, listPrice: null, availability: 'available' },
  sellador: { sku: 'STUB-SEL-030', name: 'Sellador acrílico muros 1 galón', brand: 'Marca Demo', imageUrl: img('sellador'), price: null, listPrice: null, availability: 'unknown' },
  bandeja: { sku: 'STUB-BAN-040', name: 'Bandeja para rodillo', brand: 'Marca Demo', imageUrl: img('bandeja'), price: 3290, listPrice: null, availability: 'out_of_stock' },
}

const item = (p, extra) => ({
  materialKey: extra.materialKey ?? p.sku,
  label: extra.label,
  sku: p.sku,
  name: p.name,
  imageUrl: p.imageUrl,
  brand: p.brand,
  quantity: extra.quantity,
  unit: extra.unit ?? 'un',
  unitPrice: p.price,
  subtotal: p.price === null ? null : p.price * extra.quantity,
  availability: p.availability,
  availableUnits: p.availability === 'available' ? 40 : null,
  necessity: extra.necessity ?? 'required',
  justification: extra.justification,
  group: extra.group,
  quantityBasis: extra.quantityBasis ?? 'calculated',
  calculation: extra.calculation,
  compatibility: extra.compatibility ?? 'ok',
  subjectToCommercialCheck: false,
  ruleCode: extra.ruleCode,
})

function option(tier, label, main) {
  const items = [
    item(main, { label: 'Pintura', quantity: 3, unit: 'galón', group: 'principal', justification: 'Rinde 35 m² por galón a dos manos en muro liso.', calculation: '38,4 m² × 2 manos ÷ 35 m²/galón = 2,2 → 3 galones' }),
    item(P.rodillo, { label: 'Rodillo', quantity: 1, group: 'herramientas', justification: 'Para muros lisos.', necessity: 'optional' }),
    item(P.cinta, { label: 'Cinta', quantity: 2, group: 'preparacion', justification: 'Proteger marcos y zócalos.' }),
    item(P.sellador, { label: 'Sellador', quantity: 0, group: 'preparacion', justification: 'Solo si el muro es nuevo o muy absorbente.', quantityBasis: 'requires_validation' }),
    item(P.bandeja, { label: 'Bandeja', quantity: 1, group: 'herramientas', justification: 'Para cargar el rodillo.', necessity: 'optional' }),
  ]
  const total = items.reduce((s, i) => s + (i.subtotal ?? 0), 0)
  return { tier, label, items, total, totalRequired: items.filter((i) => i.necessity === 'required').reduce((s, i) => s + (i.subtotal ?? 0), 0), totalComplete: false, withinBudget: null }
}

const PROPOSAL = {
  id: 'prop_stub_pintura_1',
  projectSessionId: 'ps_stub_1',
  projectCode: 'pintura_interior',
  definitionId: 'def_stub',
  definitionVersion: 1,
  revision: 1,
  createdAt: now(),
  currency: 'CLP',
  summary: { paintArea: 38.4, wallsNet: 38.4, coats: 2 },
  assumptions: ['Altura de muro 2,4 m', 'Se descuentan 1 puerta y 1 ventana', 'Muro liso en buen estado'],
  warnings: ['Si el muro tiene hongos, trátalo antes de pintar.'],
  options: [option('economica', 'Económica', P.pinturaEco), option('recomendada', 'Recomendada', P.pintura), option('superior', 'Superior', P.pinturaPremium)],
  gaps: [{ type: 'NO_PRICE', materialKey: 'sellador', sku: P.sellador.sku, detail: 'Sin precio vigente' }],
}

const card = (p, extra = {}) => ({ sku: p.sku, name: p.name, brand: p.brand, imageUrl: p.imageUrl, url: `https://www.mimbral.cl/p/${p.sku}`, price: p.price, listPrice: p.listPrice, availability: p.availability, ...extra })

const advisor = (blocks, status = 'IN_PROGRESS') => ({ version: 1, projectCode: 'pintura_interior', projectSessionId: 'ps_stub_1', status, blocks })

/** Respuesta del "bot" según el texto del cliente (guion fijo para la prueba). */
function botReply(text) {
  const t = text.toLowerCase()
  if (t.includes('#lento')) return null
  if (t.includes('pint') && !t.includes('compar') && !t.includes('agregar') && !t.includes('m2') && !t.includes(' x ')) {
    return {
      text: 'Te ayudo a calcular la pintura. ¿Qué vas a pintar?',
      advisor: advisor([
        { type: 'text', text: 'Te ayudo a calcular la pintura. ¿Qué vas a pintar?' },
        { type: 'specialists', primary: { code: 'pintura', name: 'Especialista en pintura' }, supporting: [{ code: 'herramientas', name: 'Herramientas' }] },
        { type: 'options', variable: 'surface', multiple: false, allowSkip: true, options: [{ value: 'muro_interior', label: 'Muro interior' }, { value: 'cielo', label: 'Cielo' }, { value: 'fachada', label: 'Fachada' }] },
        { type: 'warning', code: 'ventilation', text: 'Pinta con buena ventilación y usa mascarilla si lijas.' },
      ]),
    }
  }
  if (t.includes('muro interior')) {
    return { text: 'Perfecto. ¿Cuánto mide la pieza? (largo, ancho y alto en metros)', advisor: advisor([{ type: 'dimensions_input', variables: ['largo', 'ancho', 'alto'], unit: 'm', allowKnownArea: true }]) }
  }
  if (/\d+(?:[.,]\d+)? x \d/.test(t) || t.includes('m2')) {
    return { text: '¿Cuántas puertas y ventanas tiene?', advisor: advisor([{ type: 'counts_input', variables: [{ key: 'doors', label: 'Puertas' }, { key: 'windows', label: 'Ventanas' }], allowSkip: true }]) }
  }
  if (t.includes('puertas')) {
    return { text: '¿Cuántas manos de pintura quieres dar?', advisor: advisor([{ type: 'number_input', variable: 'coats', unit: 'manos', min: 1, max: 3, allowSkip: true }]) }
  }
  if (t.includes('manos')) {
    return {
      text: 'Esta es mi propuesta para pintar 38,4 m² a dos manos. Puedes cambiar cantidades, quitar productos o elegir otra alternativa.',
      advisor: advisor(
        [
          { type: 'text', text: 'Esta es mi propuesta…' },
          { type: 'materials_summary', summary: { paintArea: 38.4, wallsNet: 38.4, coats: 2, internalKey: 'no se muestra' }, assumptions: PROPOSAL.assumptions },
          { type: 'proposal', proposal: PROPOSAL },
          { type: 'palette', style: 'Nórdico cálido', note: 'Colores de referencia; el tono final depende de la luz de tu pieza.', colors: [{ role: 'Base', hex: '#F2EFE9', name: 'Blanco hueso', product: { sku: P.pintura.sku, name: P.pintura.name, deltaE: 1.8 } }, { role: 'Acento', hex: '#8A9A8B', name: 'Verde salvia' }, { role: 'Detalle', hex: '#C2A27A' }] },
          { type: 'sources', items: [{ title: 'Ficha técnica pintura látex (stub)', version: 3, source: 'https://ejemplo.invalid/ficha.pdf' }, { title: 'Guía de rendimiento por m²', version: 1, source: null }] },
          { type: 'quick_replies', replies: [{ label: 'Agregar la recomendada al carro', message: 'Agregar todo al carro' }, { label: 'Comparar pinturas', message: 'Comparar pinturas' }] },
        ],
        'PROPOSED',
      ),
    }
  }
  if (t.includes('agregar todo')) {
    return {
      text: 'Listo: revalidé precio y stock. Puedes agregar 3 productos a tu carro.',
      advisor: advisor([
        { type: 'cart_action', action: 'add_items', revalidatedAt: now(), items: [{ sku: P.pintura.sku, quantity: 3, name: P.pintura.name, unitPrice: P.pintura.price }, { sku: P.cinta.sku, quantity: 2, name: P.cinta.name, unitPrice: P.cinta.price }, { sku: P.rodillo.sku, quantity: 1, name: P.rodillo.name, unitPrice: P.rodillo.price }], skipped: [{ sku: P.sellador.sku, reason: 'cantidad por validar' }, { sku: P.bandeja.sku, reason: 'sin stock ahora' }] },
      ]),
    }
  }
  if (t.includes('compar')) {
    return {
      text: 'Estas son las tres pinturas que calzan con tu proyecto.',
      advisor: advisor([
        { type: 'product_cards', title: 'Pinturas para muro interior', products: [card(P.pintura, { reason: 'Mejor relación rendimiento/precio', recommendedQuantity: 3, quantityBasis: 'calculated', promotions: ['2x1 en rodillos (stub)'] }), card(P.pinturaEco, { reason: 'Más económica' }), card(P.pinturaPremium, { reason: 'Lavable, ideal para niños', compatibility: 'unknown' }), card(P.sellador, { reason: 'Para muros nuevos' })] },
        { type: 'comparison', title: 'Comparación', attributes: ['Rendimiento', 'Terminación'], products: [{ ...card(P.pintura), values: { Rendimiento: '35 m²/gal', Terminación: 'Mate' } }, { ...card(P.pinturaEco), values: { Rendimiento: '28 m²/gal', Terminación: 'Mate' } }, { ...card(P.pinturaPremium), values: { Rendimiento: '40 m²/gal' } }] },
      ]),
    }
  }
  if (t.includes('pedido')) {
    return {
      text: 'Encontré tus pedidos recientes.',
      advisor: advisor([
        {
          type: 'order_status',
          checkedAt: now(),
          orders: [
            { orderNumber: 'STUB-100245', createdAt: '2026-12-01T14:20:00.000Z', status: { code: 'PARTIALLY_SHIPPED', label: 'Despacho parcial', description: 'Parte de tu pedido ya va en camino.' }, needsAttention: false, shipments: [{ shipmentCode: 'S1', deliveryType: 'DESPACHO', status: { code: 'IN_TRANSIT', label: 'En camino' }, deliveryDate: '2026-12-09T00:00:00.000Z', carrier: 'Courier Demo', trackingNumber: 'TRK123456', trackingUrl: 'https://tracking.ejemplo.invalid/TRK123456', pickupStoreId: null }, { shipmentCode: 'S2', deliveryType: 'RETIRO', status: { code: 'READY', label: 'Listo para retiro' }, deliveryDate: '2026-12-08T00:00:00.000Z', carrier: null, trackingNumber: null, trackingUrl: 'javascript:alert(1)', pickupStoreId: 'T01' }] },
            { orderNumber: 'STUB-100198', createdAt: '2026-11-20T10:00:00.000Z', status: { code: 'DELAYED', label: 'Atrasado' }, needsAttention: true, shipments: [{ shipmentCode: 'S1', deliveryType: 'DESPACHO', status: { code: 'DELAYED', label: 'Atrasado' }, deliveryDate: null, carrier: 'Courier Demo', trackingNumber: null, trackingUrl: null, pickupStoreId: null }] },
          ],
        },
      ]),
    }
  }
  if (t.includes('confirmo el reclamo')) {
    return {
      text: 'Registré tu reclamo.',
      advisor: advisor([{ type: 'case_status', kind: 'claim', caseId: 'STUB-CSX-7781', status: 'OPEN', label: 'Recibido', orderNumber: 'STUB-100198', nextSteps: ['Te escribiremos en 24 horas hábiles', 'Puedes seguir el caso en Mis pedidos'] }]),
    }
  }
  if (t.includes('cancelar el reclamo')) {
    return { text: 'Listo, no registré el reclamo.', advisor: advisor([{ type: 'text', text: 'Listo, no registré el reclamo.' }]) }
  }
  if (t.includes('reclamo')) {
    return {
      text: 'Antes de registrar el reclamo, confirma los datos.',
      advisor: advisor([{ type: 'confirm_request', action: 'create_claim', summary: ['Pedido STUB-100198', 'Motivo: despacho atrasado', 'Contacto: el correo de tu cuenta'], confirmMessage: 'Sí, confirmo el reclamo', cancelMessage: 'No, cancelar el reclamo' }]),
    }
  }
  if (t.includes('ejecutivo')) {
    return { text: 'Te comunico con un ejecutivo.', advisor: advisor([{ type: 'text', text: 'Te comunico con un ejecutivo.' }, { type: 'human_handoff', reason: 'HUMAN_REQUESTED' }], 'ESCALATED'), status: 'HUMAN_REQUIRED', agentFollowUp: 'Hola, soy Carla del equipo de ventas (stub). ¿En qué te ayudo?' }
  }
  if (t.includes('raro')) {
    return {
      text: 'Texto con <img src=x onerror="alert(1)"> y un [enlace](javascript:alert(1)) **en markdown**: debe verse como texto plano.',
      advisor: advisor([
        { type: 'future_block_v9', payload: { anything: true } },
        { type: 'proposal', proposal: { broken: true } },
        { type: 'warning', code: 'x', text: '<b>Esto no es negrita</b>' },
      ]),
    }
  }
  return { text: 'Puedo ayudarte con proyectos (pintar, instalar), comparar productos, revisar tus pedidos o registrar un reclamo.', advisor: advisor([{ type: 'quick_replies', replies: [{ label: 'Quiero pintar mi pieza', message: 'Quiero pintar mi pieza' }, { label: '¿Dónde está mi pedido?', message: '¿Dónde está mi pedido?' }] }]) }
}

/* ------------------------------------------------------------------ http */
function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}
const ok = (res, data, status = 200) => send(res, status, { success: true, data })
const fail = (res, status, code, message) => send(res, status, { success: false, code, message, statusCode: status })

function ownerOf(req) {
  const auth = req.headers.authorization
  if (auth?.startsWith('Bearer ')) {
    try {
      const payload = JSON.parse(Buffer.from(auth.slice(7).split('.')[1], 'base64url').toString())
      if (payload.sub) return `c:${payload.sub}`
    } catch {
      /* token inválido = anónimo */
    }
  }
  const sid = req.headers['x-session-id']
  return sid ? `g:${sid}` : 'a'
}

function session(req, res) {
  const token = req.headers['x-chat-token']
  const s = token && sessions.get(token)
  if (!s || s.revoked || s.owner !== ownerOf(req)) {
    fail(res, 401, 'HTTP_401', 'Sesión de chat inválida o vencida')
    return null
  }
  return s
}

function cartView(cart) {
  const items = [...cart.items.values()]
  const totalQ = items.reduce((s, i) => s + i.quantity, 0)
  const total = items.reduce((s, i) => s + (i.price ?? 0) * i.quantity, 0)
  const clp = (n) => `$${n.toLocaleString('es-CL')}`
  return {
    cartId: cart.cartId,
    itemCount: items.length,
    totalQuantity: totalQ,
    currency: 'CLP',
    items: items.map((i) => ({ itemId: i.itemId, sku: i.sku, name: i.name, quantity: i.quantity, unitPriceFormatted: clp(i.price ?? 0), totalFormatted: clp((i.price ?? 0) * i.quantity) })),
    totals: { subtotalFormatted: clp(total), discountFormatted: clp(0), shippingFormatted: clp(0), totalFormatted: clp(total) },
  }
}

const SVG_COLORS = { pintura: '#284270', pintura2: '#5f92de', pintura3: '#16253f', rodillo: '#e96737', cinta: '#f5c03e', sellador: '#45914b', bandeja: '#785fdb' }
function svgFor(name) {
  const c = SVG_COLORS[name] ?? '#5f7385'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#ffffff"/><rect x="30" y="34" width="60" height="66" rx="6" fill="${c}"/><rect x="26" y="26" width="68" height="12" rx="4" fill="#9aa7b4"/><path d="M44 26 Q60 8 76 26" stroke="#9aa7b4" stroke-width="4" fill="none"/><text x="60" y="74" font-family="sans-serif" font-size="11" fill="#fff" text-anchor="middle">STUB</text></svg>`
}

async function readBody(req) {
  let raw = ''
  for await (const chunk of req) raw += chunk
  try {
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`)
  const path = url.pathname.startsWith(PREFIX) ? url.pathname.slice(PREFIX.length) : url.pathname
  const body = req.method === 'POST' || req.method === 'PATCH' ? await readBody(req) : undefined
  log.push({ at: now(), method: req.method, path: path + url.search, owner: ownerOf(req), body })

  // ---- control del stub
  if (path === '/__stub/log') return send(res, 200, log)
  if (path === '/__stub/expire-tokens' && req.method === 'POST') {
    for (const s of sessions.values()) s.revoked = true
    return send(res, 200, { revoked: sessions.size })
  }
  if (path.startsWith('/__stub/img/')) {
    res.writeHead(200, { 'content-type': 'image/svg+xml' })
    return res.end(svgFor(path.slice('/__stub/img/'.length).replace(/\.svg$/, '')))
  }

  // ---- chat (contrato de web-bff advisor-chat)
  if (path === '/chat/sessions' && req.method === 'POST') {
    const token = `stub.${randomBytes(16).toString('base64url')}`
    const expiresAt = new Date(Date.now() + 86400_000).toISOString()
    sessions.set(token, { owner: ownerOf(req), sk: id('ws'), messages: [], status: null, revoked: false })
    return ok(res, { chatToken: token, expiresAt }, 201)
  }
  if (path === '/chat/messages' && req.method === 'POST') {
    const s = session(req, res)
    if (!s) return
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    if (!text || text.length > 1000 || !/^[A-Za-z0-9_-]{8,64}$/.test(body.clientMessageId ?? '')) return fail(res, 400, 'VALIDATION_ERROR', 'Datos inválidos')
    if (text.includes('#429')) return fail(res, 429, 'HTTP_429', 'Estás enviando mensajes muy seguido. Espera un momento.')
    if (s.messages.some((m) => m.clientMessageId === body.clientMessageId)) return ok(res, { accepted: true, duplicate: true }, 202)
    s.messages.push({ id: id('msg'), sender: 'customer', text, advisor: null, createdAt: now(), clientMessageId: body.clientMessageId })
    s.status ??= 'BOT_ACTIVE'
    const reply = s.status === 'HUMAN_REQUIRED' ? null : botReply(text)
    if (reply) {
      setTimeout(() => {
        s.messages.push({ id: id('msg'), sender: 'bot', text: reply.text, advisor: reply.advisor, createdAt: now() })
        if (reply.status) s.status = reply.status
        if (reply.agentFollowUp) setTimeout(() => s.messages.push({ id: id('msg'), sender: 'agent', text: reply.agentFollowUp, advisor: null, createdAt: now() }), 2500)
      }, BOT_DELAY_MS)
    }
    return ok(res, { accepted: true, duplicate: false }, 202)
  }
  if (path === '/chat/messages' && req.method === 'GET') {
    const s = session(req, res)
    if (!s) return
    const after = url.searchParams.get('after')
    if (after && Number.isNaN(new Date(after).getTime())) return fail(res, 400, 'BAD_REQUEST', 'after inválido')
    const list = s.messages.filter((m) => !after || m.createdAt > after).slice(0, 50)
    const status = !s.status ? 'new' : s.status === 'HUMAN_REQUIRED' ? 'human' : s.status === 'CLOSED' ? 'closed' : 'bot'
    return ok(res, { status, messages: list.map(({ clientMessageId: _c, ...m }) => m) })
  }
  if (path === '/chat/proposals/revalidate' && req.method === 'POST') {
    const s = session(req, res)
    if (!s) return
    if (body.proposalId !== PROPOSAL.id) return fail(res, 404, 'HTTP_404', 'Propuesta no encontrada')
    const offered = new Map(PROPOSAL.options.flatMap((o) => o.items).map((i) => [i.sku, i]))
    for (const l of body.items ?? []) if (!offered.has(l.sku)) return fail(res, 400, 'HTTP_400', `El SKU ${l.sku} no es parte de la propuesta`)
    const lines = body.items.map((l) => {
      const it = offered.get(l.sku)
      // El stub sube el precio de la cinta para mostrar el flujo de reconfirmación.
      const current = it.sku === P.cinta.sku ? 2790 : it.unitPrice
      const availableUnits = it.availability === 'out_of_stock' ? 0 : it.availability === 'available' ? 40 : null
      let issue
      if (current === null) issue = 'PRICE_UNKNOWN'
      else if (availableUnits === null) issue = 'STOCK_UNKNOWN'
      else if (availableUnits <= 0) issue = 'OUT_OF_STOCK'
      else if (availableUnits < l.quantity) issue = 'INSUFFICIENT_STOCK'
      return { sku: l.sku, name: it.name, quantity: l.quantity, unitPrice: current, previousUnitPrice: it.unitPrice, priceChanged: current !== null && it.unitPrice !== null && current !== it.unitPrice, availability: availableUnits === null ? 'unknown' : availableUnits > 0 ? 'available' : 'out_of_stock', availableUnits, ok: issue === undefined || issue === 'STOCK_UNKNOWN', issue }
    })
    const total = lines.reduce((s2, l) => s2 + (l.unitPrice ?? 0) * l.quantity, 0)
    return ok(res, { proposalId: PROPOSAL.id, lines, total, priceChanged: lines.some((l) => l.priceChanged), allOk: lines.every((l) => l.ok), requiresConfirmation: lines.some((l) => l.priceChanged || !l.ok) })
  }
  if (path === '/chat/proposals/feedback' && req.method === 'POST') {
    const s = session(req, res)
    if (!s) return
    return ok(res, { ok: true })
  }

  // ---- carro mínimo (para observar el espejo del CartContext a cart-service)
  const priceOf = (sku) => Object.values(P).find((p) => p.sku === sku)
  if (path === '/cart' && req.method === 'POST') {
    const cart = { cartId: id('cart'), items: new Map() }
    carts.set(cart.cartId, cart)
    return ok(res, cartView(cart), 201)
  }
  const m = path.match(/^\/cart\/([^/]+)(?:\/items(?:\/([^/]+))?)?$/)
  if (m && carts.has(m[1])) {
    const cart = carts.get(m[1])
    if (req.method === 'GET' && !path.includes('/items')) return ok(res, cartView(cart))
    if (req.method === 'POST' && path.endsWith('/items')) {
      const p = priceOf(body.sku)
      const ex = cart.items.get(body.sku)
      if (ex) ex.quantity += body.quantity
      else cart.items.set(body.sku, { itemId: id('it'), sku: body.sku, name: p?.name ?? body.sku, price: p?.price ?? null, quantity: body.quantity })
      return ok(res, cartView(cart))
    }
  }

  // ---- resto del BFF (home, catálogo, navegación…): NO implementado en el stub.
  // Se responde con el sobre de error (200 + success:false) para que el front
  // caiga a sus datos de maqueta como ante una caída del BFF, sin ensuciar la
  // consola con "Failed to load resource" ajenos al widget.
  return send(res, 200, { success: false, code: 'NOT_IMPLEMENTED_IN_STUB', message: 'Endpoint no implementado en el stub', statusCode: 501 })
})

server.listen(PORT, () => console.log(`[stub del BFF] escuchando en http://localhost:${PORT}${PREFIX} — NO es el web-bff real`))
