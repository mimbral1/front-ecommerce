/**
 * Verificación en navegador del asistente de compra CONTRA EL STUB DEL BFF
 * (docs/asistente/verificacion/stub-bff.mjs). No usa servicios reales.
 *
 * Requisitos: stub en :3080 y Vite en :5173 con
 *   VITE_BFF_URL=/api/web-bff VITE_ADVISOR_CHAT_ENABLED=true npx vite --port 5173
 * y, para el chequeo "apagado", un Vite en :5174 SIN VITE_ADVISOR_CHAT_ENABLED.
 *
 * Uso: node docs/asistente/verificacion/verify-widget.cjs [--skip-timeout]
 * Salida: capturas en docs/asistente/evidencia/ + resultados.json
 */
const { chromium, devices } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')

const BASE = process.env.BASE_URL ?? 'http://localhost:5173'
const BASE_OFF = process.env.BASE_URL_OFF ?? 'http://localhost:5174'
const STUB = process.env.STUB_URL ?? 'http://localhost:3080/api/web-bff'
const OUT = path.resolve(__dirname, '../evidencia')
const SKIP_TIMEOUT = process.argv.includes('--skip-timeout')
fs.mkdirSync(OUT, { recursive: true })

const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(`${pass ? 'OK  ' : 'FAIL'} ${name}${detail ? ` — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`)
}

async function stubLog() {
  const r = await fetch(`${STUB}/__stub/log`)
  return r.json()
}

/** Avisos del router que la app ya emite sin el asistente (se miden en la página con el flag apagado). */
const ROUTER_WARN = /React Router Future Flag Warning/
/** Errores de red que el navegador registra en los escenarios de error provocados a propósito (429, red caída, 401). */
const PROVOKED = /Failed to load resource: (the server responded with a status of (429|401)|net::ERR_INTERNET_DISCONNECTED)/
const unexpected = (list) => list.filter((m) => !ROUTER_WARN.test(m) && !PROVOKED.test(m))

function watchConsole(page, bucket) {
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') bucket.push(`${msg.type()}: ${msg.text()}`)
  })
  page.on('pageerror', (err) => bucket.push(`pageerror: ${err.message}`))
}

const shot = async (page, name) => {
  await page.waitForTimeout(250)
  await page.screenshot({ path: path.join(OUT, name) })
  console.log(`     📷 ${name}`)
}

async function openPanel(page) {
  await page.getByRole('button', { name: 'Abrir asistente de compra' }).click()
  await page.getByRole('dialog', { name: 'Asistente de compra' }).waitFor()
}

async function send(page, text) {
  const box = page.getByLabel('Escribe tu mensaje')
  await box.fill(text)
  await box.press('Enter')
}

/** Espera a que haya `n` mensajes del bot/ejecutivo en el panel. */
async function waitReplies(page, n, sel = '.adv-msg--bot') {
  await page.waitForFunction(([s, k]) => document.querySelectorAll(s).length >= k, [sel, n], { timeout: 20000 })
  await page.waitForTimeout(300)
}

const lastBot = (page) => page.locator('.adv-msg--bot').last()

async function cartLines(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('mimbral.cart') ?? '[]'))
}

/* ======================================================================= */
async function desktop(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, locale: 'es-CL' })
  const page = await ctx.newPage()
  const errors = []
  watchConsole(page, errors)

  await page.goto(`${BASE}/`)
  await page.getByRole('button', { name: 'Abrir asistente de compra' }).waitFor()
  await shot(page, 'escritorio-01-boton-flotante.png')

  // --- Apertura + foco
  await openPanel(page)
  const focusedIsInput = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === null && document.activeElement?.tagName === 'TEXTAREA')
  check('Escritorio: al abrir, el foco va al campo de mensaje', focusedIsInput)
  await shot(page, 'escritorio-02-bienvenida.png')

  // --- Flujo calculadora → propuesta
  await page.getByRole('button', { name: 'Quiero pintar mi pieza' }).click()
  await page.locator('.adv-typing').waitFor({ timeout: 5000 })
  check('Indicador de procesamiento visible mientras espera', await page.locator('.adv-typing').isVisible())
  await shot(page, 'escritorio-03-procesando.png')
  await waitReplies(page, 1)
  check('Bloques options/warning/specialists renderizados', (await lastBot(page).locator('.adv-chip').count()) >= 3 && (await lastBot(page).locator('.adv-warning').count()) === 1 && (await lastBot(page).locator('.adv-specialists').count()) === 1)
  await shot(page, 'escritorio-04-opciones-especialista-advertencia.png')

  await lastBot(page).getByRole('button', { name: 'Muro interior' }).click()
  await waitReplies(page, 2)
  await lastBot(page).getByLabel('Largo (m)').fill('4')
  await lastBot(page).getByLabel('Ancho (m)').fill('3,2')
  await lastBot(page).getByLabel('Alto (m)').fill('2,4')
  await shot(page, 'escritorio-05-calculadora-medidas.png')
  await lastBot(page).getByLabel('Alto (m)').press('Enter')
  await waitReplies(page, 3)
  await lastBot(page).getByRole('group', { name: 'Ventanas' }).getByRole('button', { name: 'Sumar' }).click()
  await shot(page, 'escritorio-06-calculadora-conteos.png')
  await lastBot(page).getByRole('button', { name: 'Enviar' }).click()
  await waitReplies(page, 4)
  const num = lastBot(page).getByRole('textbox')
  await num.fill('2')
  await num.press('Enter')
  await waitReplies(page, 5)

  const sentTexts = (await stubLog()).filter((l) => l.method === 'POST' && l.path === '/chat/messages').map((l) => l.body.text)
  check('Las calculadoras envían mensajes de vuelta', ['Muro interior', '4 x 3,2 x 2,4 m', '1 puertas y 2 ventanas', '2 manos'].every((t) => sentTexts.includes(t)), sentTexts)

  const prop = lastBot(page).locator('.adv-proposal')
  await lastBot(page).locator('.adv-summary').scrollIntoViewIfNeeded()
  await shot(page, 'escritorio-07-resumen-supuestos.png')
  await prop.scrollIntoViewIfNeeded()
  await shot(page, 'escritorio-08-propuesta.png')
  check('Precio nulo se muestra como "Precio no disponible"', (await prop.getByText('Precio no disponible').count()) >= 1)
  check('Imagen real del producto (imageUrl) en la propuesta', (await prop.locator('img[src*="__stub/img/pintura"]').count()) >= 1)
  const href = await prop.getByRole('link', { name: /Pintura látex interior blanco/ }).first().getAttribute('href')
  check('Enlace a la ficha con la ruta del front (/producto/:sku)', href === '#/producto/STUB-PINT-001', href)

  // Alternativas con teclado (ArrowRight) y cantidades editables
  await prop.getByRole('tab', { name: /Recomendada/ }).focus()
  await page.keyboard.press('ArrowRight')
  check('Pestañas de alternativas navegables con flechas', (await prop.getByRole('tab', { selected: true }).textContent()).includes('Superior'))
  await page.keyboard.press('ArrowLeft')
  await prop.getByRole('group', { name: 'Cantidad de Pintura látex interior blanco 1 galón' }).getByRole('button', { name: 'Sumar' }).click()
  const qty = await prop.getByRole('group', { name: 'Cantidad de Pintura látex interior blanco 1 galón' }).locator('span').textContent()
  check('Cantidad editable en la propuesta', qty === '4', qty)

  await lastBot(page).locator('.adv-palette').scrollIntoViewIfNeeded()
  await shot(page, 'escritorio-09-paleta-fuentes-respuestas.png')
  check('Fuentes sin enlaces (texto plano)', (await lastBot(page).locator('.adv-sources a').count()) === 0)

  // Agregar al carro desde la propuesta: revalida → cambió precio → confirmar
  const cartBefore = await cartLines(page)
  await prop.getByRole('button', { name: 'Agregar al carro' }).click()
  await prop.getByRole('alert').waitFor()
  check('Revalidación muestra cambio de precio antes de agregar', (await prop.getByRole('alert').textContent()).includes('precio ahora $2.790'))
  check('Nada se agrega antes de confirmar', JSON.stringify(await cartLines(page)) === JSON.stringify(cartBefore))
  await prop.getByRole('alert').scrollIntoViewIfNeeded()
  await shot(page, 'escritorio-10-revalidacion-cambio-precio.png')
  await prop.getByRole('button', { name: 'Confirmar y agregar' }).click()
  await page.locator('.toast.is-visible').waitFor({ timeout: 5000 })
  const afterProp = await cartLines(page)
  check('CartContext actualizado tras confirmar (propuesta)', afterProp.some((l) => l.productId === 'STUB-PINT-001' && l.qty === 4) && afterProp.some((l) => l.productId === 'STUB-CIN-020'), afterProp)
  await page.waitForTimeout(800)
  const log1 = await stubLog()
  const reval = log1.filter((l) => l.path === '/chat/proposals/revalidate')
  check('Revalidate llamado con la selección (incluye cantidad editada)', reval.length === 1 && reval[0].body.items.some((i) => i.sku === 'STUB-PINT-001' && i.quantity === 4), reval[0]?.body)
  const cartCalls = log1.filter((l) => /^\/cart(\/|$)/.test(l.path) && l.method === 'POST')
  check('API real del carro llamada (POST /cart y /cart/:id/items)', cartCalls.some((l) => l.path === '/cart') && cartCalls.some((l) => /\/items$/.test(l.path) && l.body.sku === 'STUB-PINT-001'), cartCalls.map((l) => `${l.method} ${l.path} ${JSON.stringify(l.body)}`))
  check('Un solo carrito creado aunque se agreguen varias líneas a la vez', cartCalls.filter((l) => l.path === '/cart').length === 1 && new Set(cartCalls.filter((l) => /\/items$/.test(l.path)).map((l) => l.path)).size === 1)
  check('Feedback de propuesta enviado', log1.some((l) => l.path === '/chat/proposals/feedback' && l.body.accepted === true))
  check('Sellador sin cantidad / bandeja sin stock no se agregan', !afterProp.some((l) => l.productId === 'STUB-SEL-030' || l.productId === 'STUB-BAN-040'))
  await shot(page, 'escritorio-11-agregado-toast.png')

  // Comparación + tarjetas de producto
  await send(page, 'Comparar pinturas')
  await waitReplies(page, 6)
  const cards = lastBot(page).locator('.adv-pcard')
  check('Tarjetas de producto con imagen, precio y stock', (await cards.count()) === 4 && (await cards.first().locator('img').count()) === 1)
  check('Precio de lista tachado solo si viene mayor', (await cards.first().locator('s').textContent()) === '$18.990')
  check('Tarjeta sin precio: "Precio no disponible" y sin botón agregar', (await cards.nth(3).getByText('Precio no disponible').count()) === 1 && (await cards.nth(3).getByRole('button', { name: /Agregar/ }).count()) === 0)
  await lastBot(page).locator('.adv-pcards').scrollIntoViewIfNeeded()
  await shot(page, 'escritorio-12-tarjetas-producto.png')
  await lastBot(page).locator('.adv-compare').scrollIntoViewIfNeeded()
  await shot(page, 'escritorio-13-comparacion.png')
  await cards.nth(1).getByRole('button', { name: 'Agregar al carro' }).click()
  await page.waitForTimeout(600)
  check('Agregar desde tarjeta actualiza el carro', (await cartLines(page)).some((l) => l.productId === 'STUB-PINT-002' && l.qty === 1))

  // cart_action: revalida contra la propuesta de la conversación
  await send(page, 'Agregar todo al carro')
  await waitReplies(page, 7)
  const ca = lastBot(page).locator('section[aria-label="Agregar al carro"]')
  await ca.scrollIntoViewIfNeeded()
  await shot(page, 'escritorio-14-cart-action.png')
  const nReval = (await stubLog()).filter((l) => l.path === '/chat/proposals/revalidate').length
  await ca.getByRole('button', { name: /Agregar 3 productos/ }).click()
  await ca.getByRole('alert').waitFor()
  check('cart_action revalida vía /chat/proposals/revalidate antes de agregar', (await stubLog()).filter((l) => l.path === '/chat/proposals/revalidate').length === nReval + 1)
  await ca.getByRole('button', { name: 'Confirmar y agregar' }).click()
  await page.waitForTimeout(600)
  const afterCa = await cartLines(page)
  check('cart_action agrega al carro real tras confirmar', afterCa.find((l) => l.productId === 'STUB-PINT-001')?.qty === 7, afterCa)

  // Continuidad: recargar y recuperar historial
  const before = await page.locator('.adv-msg').count()
  await page.reload()
  await openPanel(page)
  await waitReplies(page, 7)
  const after = await page.locator('.adv-msg').count()
  check('Recarga: historial recuperado con GET /chat/messages', after === before, { before, after })
  await shot(page, 'escritorio-15-historial-recuperado.png')

  // Postventa
  await send(page, '¿Dónde está mi pedido?')
  await waitReplies(page, 8)
  const orders = lastBot(page).locator('.adv-orders')
  const track = orders.getByRole('link', { name: /Seguir envío/ })
  check('order_status: entrega parcial (2 partes) y estados', (await orders.getByText('Parte 2 de 2').count()) === 1 && (await orders.getByText('Listo para retiro').count()) === 1)
  check('Seguimiento abre en pestaña nueva con rel=noopener noreferrer', (await track.count()) === 1 && (await track.getAttribute('rel')) === 'noopener noreferrer' && (await track.getAttribute('target')) === '_blank')
  check('URL de seguimiento no-https (javascript:) no se convierte en enlace', (await orders.locator('a[href^="javascript"]').count()) === 0)
  await orders.scrollIntoViewIfNeeded()
  await shot(page, 'escritorio-16-estado-pedidos.png')

  await send(page, 'Quiero hacer un reclamo')
  await waitReplies(page, 9)
  await lastBot(page).locator('.adv-confirm').scrollIntoViewIfNeeded()
  await shot(page, 'escritorio-17-confirmacion.png')
  await lastBot(page).getByRole('button', { name: 'Confirmar' }).click()
  await waitReplies(page, 10)
  check('confirm_request envía confirmMessage', (await stubLog()).some((l) => l.path === '/chat/messages' && l.body?.text === 'Sí, confirmo el reclamo'))
  check('case_status renderizado', (await lastBot(page).getByText('Reclamo STUB-CSX-7781').count()) === 1)
  await shot(page, 'escritorio-18-estado-caso.png')

  // Texto con HTML/markdown + bloque desconocido
  await send(page, 'algo raro')
  await waitReplies(page, 11)
  const injected = await page.evaluate(() => document.querySelectorAll('.adv-panel img[src="x"], .adv-panel b, .adv-panel a[href^="javascript"]').length)
  check('HTML/markdown del modelo se muestra como texto (sin inyección)', injected === 0 && (await lastBot(page).getByText('<img src=x onerror="alert(1)">', { exact: false }).count()) === 1)
  check('Bloque desconocido y propuesta malformada se ignoran', (await lastBot(page).locator('.adv-proposal').count()) === 0 && (await lastBot(page).locator('.adv-warning').count()) === 1)
  await shot(page, 'escritorio-19-texto-plano-bloque-desconocido.png')

  // Errores: 429
  await send(page, 'hola #429')
  await page.getByRole('alert').filter({ hasText: 'muy seguido' }).waitFor()
  check('429: aviso de "muy seguido" y mensaje queda para reintentar', (await page.locator('.adv-bubble--failed').count()) === 1)
  await shot(page, 'escritorio-20-error-429.png')
  await page.getByRole('button', { name: 'Descartar aviso' }).click()

  // Errores: red caída en el polling
  await page.route('**/api/web-bff/chat/messages*', (route) => (route.request().method() === 'GET' ? route.abort('internetdisconnected') : route.continue()))
  await page.getByRole('button', { name: 'Cerrar asistente' }).click()
  await openPanel(page)
  await page.getByRole('alert').filter({ hasText: 'Sin conexión' }).waitFor({ timeout: 10000 })
  check('Error de red: aviso con "Reintentar"', (await page.getByRole('button', { name: 'Reintentar', exact: true }).count()) === 1)
  await shot(page, 'escritorio-21-error-red.png')
  await page.unroute('**/api/web-bff/chat/messages*')
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click()
  await page.waitForFunction(() => !document.querySelector('.adv-error'), null, { timeout: 10000 })
  check('Tras reintentar, el aviso de red desaparece', true)

  // 401: token vencido → sesión nueva automática
  await fetch(`${STUB}/__stub/expire-tokens`, { method: 'POST' })
  const sessionsBefore = (await stubLog()).filter((l) => l.path === '/chat/sessions').length
  await send(page, 'Hola de nuevo')
  await page.getByText('empezamos una nueva').waitFor({ timeout: 10000 })
  await waitReplies(page, 1)
  check('401: se abre una sesión nueva y el mensaje se entrega', (await stubLog()).filter((l) => l.path === '/chat/sessions').length === sessionsBefore + 1)
  await shot(page, 'escritorio-22-sesion-renovada-401.png')

  // Derivación a ejecutivo
  await send(page, 'Quiero hablar con un ejecutivo')
  await waitReplies(page, 1, '.adv-msg--agent')
  check('human_handoff: aviso de ejecutivo + mensaje del ejecutivo', (await page.locator('.adv-handoff').count()) === 1 && (await page.getByText('Te atiende un ejecutivo de Mimbral').count()) === 1)
  await shot(page, 'escritorio-23-derivacion-ejecutivo.png')

  // Teclado: Tab cíclico dentro del panel, Escape cierra y devuelve el foco
  const inside = []
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    inside.push(await page.evaluate(() => !!document.activeElement?.closest('.adv-panel')))
  }
  check('Tab mantiene el foco dentro del panel (40 tabs)', inside.every(Boolean))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  check('Escape cierra y el foco vuelve al botón flotante', (await page.locator('.adv-panel').count()) === 0 && (await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Abrir asistente de compra')

  // Carro real del front con lo agregado desde el chat
  await page.goto(`${BASE}/#/carro`)
  await page.waitForTimeout(800)
  await shot(page, 'escritorio-24-carro-del-front.png')
  check('Página del carro muestra productos agregados desde el chat', (await page.getByText('Pintura látex interior blanco 1 galón').count()) >= 1)

  // Timeout de respuesta (60 s)
  if (!SKIP_TIMEOUT) {
    await page.goto(`${BASE}/`)
    await openPanel(page)
    await page.getByRole('button', { name: 'Nueva conversación' }).click()
    await send(page, 'pregunta #lento')
    await page.getByText('tardando más de lo habitual').waitFor({ timeout: 90000 })
    check('Timeout: aviso de demora tras 60 s sin respuesta', true)
    await shot(page, 'escritorio-25-timeout.png')
  }

  check('Escritorio: sin errores ni warnings de consola propios del asistente', unexpected(errors).length === 0, unexpected(errors))
  check('Escritorio: solo errores de red de los escenarios provocados (429/red/401)', errors.filter((m) => PROVOKED.test(m)).length === 3, errors.filter((m) => PROVOKED.test(m)))
  await ctx.close()
}

/* ======================================================================= */
async function mobile(browser) {
  const { defaultBrowserType: _d, ...iphone } = devices['iPhone 13']
  const ctx = await browser.newContext({ ...iphone, deviceScaleFactor: 1, locale: 'es-CL' })
  const page = await ctx.newPage()
  const errors = []
  watchConsole(page, errors)

  await page.goto(`${BASE}/`)
  await page.getByRole('button', { name: 'Abrir asistente de compra' }).waitFor()
  await shot(page, 'movil-01-boton-flotante.png')
  await openPanel(page)
  await page.waitForTimeout(500) // animación sheetUp
  const box = await page.locator('.adv-panel').boundingBox()
  check('Móvil: bottom sheet a todo el ancho, anclado abajo', box && Math.round(box.width) === 390 && Math.round(box.y + box.height) === 664 && box.y < 60, box)
  await shot(page, 'movil-02-bottom-sheet.png')

  await send(page, 'Quiero pintar mi pieza')
  await page.locator('.adv-typing').waitFor()
  await shot(page, 'movil-03-procesando.png')
  await waitReplies(page, 1)
  await lastBot(page).getByRole('button', { name: 'Muro interior' }).click()
  await waitReplies(page, 2)
  await lastBot(page).getByLabel('¿Ya sabes los m²?').fill('38,4')
  await shot(page, 'movil-04-calculadora.png')
  await lastBot(page).getByRole('button', { name: 'Usar m²' }).click()
  await waitReplies(page, 3)
  await lastBot(page).getByRole('button', { name: 'Enviar' }).click()
  await waitReplies(page, 4)
  await lastBot(page).getByRole('textbox').fill('2')
  await lastBot(page).getByRole('textbox').press('Enter')
  await waitReplies(page, 5)
  await lastBot(page).locator('.adv-proposal').scrollIntoViewIfNeeded()
  await shot(page, 'movil-05-propuesta.png')
  await lastBot(page).locator('.adv-proposal .adv-total').scrollIntoViewIfNeeded()
  await shot(page, 'movil-06-propuesta-total.png')

  await send(page, 'Comparar pinturas')
  await waitReplies(page, 6)
  await lastBot(page).locator('.adv-pcards').scrollIntoViewIfNeeded()
  await lastBot(page).locator('.adv-pcard').first().getByRole('button', { name: 'Agregar al carro' }).click()
  await page.locator('.toast.is-visible').waitFor({ timeout: 5000 })
  check('Móvil: agregar desde tarjeta actualiza el carro (CartContext)', (await cartLines(page)).some((l) => l.productId === 'STUB-PINT-001' && l.qty === 3))
  await shot(page, 'movil-07-tarjetas-agregado-toast.png')

  await send(page, '¿Dónde está mi pedido?')
  await waitReplies(page, 7)
  await lastBot(page).locator('.adv-orders').scrollIntoViewIfNeeded()
  await shot(page, 'movil-08-estado-pedidos.png')

  await page.getByRole('button', { name: 'Cerrar asistente' }).click()
  check('Móvil: al cerrar vuelve el botón flotante', await page.getByRole('button', { name: 'Abrir asistente de compra' }).isVisible())
  check('Móvil: sin errores ni warnings de consola propios del asistente', unexpected(errors).length === 0, unexpected(errors))
  await ctx.close()
}

/* ======================================================================= */
async function loggedIn(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errors = []
  watchConsole(page, errors)
  // JWT de prueba (sin firma válida: el stub solo lee `sub`, como pista del dueño).
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const jwt = `${b64({ alg: 'none' })}.${b64({ sub: 'cust-42' })}.x`
  await page.goto(`${BASE}/`)
  await page.evaluate((t) => {
    localStorage.setItem('mimbral.token', t)
    localStorage.setItem('mimbral.customer', JSON.stringify({ id: 'cust-42', name: 'Cliente Stub', type: 'b2c' }))
  }, jwt)
  await page.reload()
  await openPanel(page)
  await send(page, '¿Dónde está mi pedido?')
  await waitReplies(page, 1)
  const log = await stubLog()
  const sess = log.filter((l) => l.path === '/chat/sessions').pop()
  check('Cliente logueado: la sesión de chat se crea con su JWT (dueño c:<sub>)', sess?.owner === 'c:cust-42', sess?.owner)
  // Cierra sesión → el token de chat del cliente no se reutiliza como invitado
  await page.evaluate(() => localStorage.removeItem('mimbral.token'))
  await page.reload()
  await openPanel(page)
  await page.waitForTimeout(800)
  check('Tras cerrar sesión no se recupera el chat del cliente', (await page.locator('.adv-msg').count()) === 0)
  await send(page, 'Hola')
  await waitReplies(page, 1)
  const sess2 = (await stubLog()).filter((l) => l.path === '/chat/sessions').pop()
  check('Invitado: nueva sesión con dueño de invitado (x-session-id)', sess2?.owner?.startsWith('g:'), sess2?.owner)
  check('Logueado/invitado: sin errores ni warnings de consola propios del asistente', unexpected(errors).length === 0, unexpected(errors))
  await ctx.close()
}

async function disabled(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const baseline = []
  watchConsole(page, baseline)
  try {
    await page.goto(`${BASE_OFF}/`, { timeout: 15000 })
    await page.waitForTimeout(1000)
    check('Línea base (asistente apagado): los avisos "React Router Future Flag" ya existen sin el asistente', baseline.some((m) => ROUTER_WARN.test(m)), baseline)
    check('Flag apagado: no se monta el asistente (queda el botón de ayuda original)', (await page.locator('.adv-fab').count()) === 0 && (await page.locator('a.chatfab[href="#chat"]').count()) === 1)
  } catch (e) {
    check('Flag apagado: servidor :5174 no disponible', false, String(e))
  }
  await ctx.close()
}

;(async () => {
  const browser = await chromium.launch()
  try {
    await desktop(browser)
    await mobile(browser)
    await loggedIn(browser)
    await disabled(browser)
  } catch (e) {
    check('Ejecución sin excepciones', false, String(e?.stack ?? e))
  } finally {
    await browser.close()
    fs.writeFileSync(path.join(OUT, 'resultados.json'), JSON.stringify({ fuente: 'STUB DEL BFF (no servicios reales)', fecha: new Date().toISOString(), results }, null, 2))
    const failed = results.filter((r) => !r.pass)
    console.log(`\n${results.length - failed.length}/${results.length} chequeos OK`)
    process.exit(failed.length ? 1 : 0)
  }
})()
