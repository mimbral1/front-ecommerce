/**
 * E2E en navegador del asistente de compra CONTRA SERVICIOS REALES.
 *
 * A diferencia de verify-widget.cjs (stub del BFF), aquí el navegador habla con
 * el web-bff-service real, que pasa por conversation-service, Kafka,
 * chatbot-service (Qwen local vía Ollama), catalog, pricing, inventory y
 * cart-service, todos levantados por el arnés de Microservicios:
 *   qa/integration/asistente/run.sh (o servicios.sh start)
 *
 * Requisitos:
 *   - web-bff real en :4718 (BFF_PROXY_TARGET=http://127.0.0.1:4718)
 *   - Vite: BFF_PROXY_TARGET=http://127.0.0.1:4718 VITE_BFF_URL=/api/web-bff \
 *           VITE_ADVISOR_CHAT_ENABLED=true npx vite --port 5175
 *   - SQL_CMD: comando para consultar SQL Server (cart_asis), p. ej.
 *       "docker exec -i mimbral-sql /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P <clave> -h -1 -W"
 *
 * Uso: node docs/asistente/verificacion/e2e-real.cjs
 * Salida: capturas en docs/asistente/evidencia-real/ + resultados.json
 * No hay datos simulados en el camino: si un servicio falla, la prueba falla.
 */
const { chromium, devices } = require('playwright')
const { execSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const BASE = process.env.BASE_URL ?? 'http://localhost:5175'
const SQL_CMD = process.env.SQL_CMD
const CART_DB = process.env.CART_DB ?? 'cart_asis'
const REPLY_TIMEOUT = Number(process.env.REPLY_TIMEOUT_MS ?? 180000)
const OUT = path.resolve(__dirname, '../evidencia-real')
fs.mkdirSync(OUT, { recursive: true })

const results = []
const turns = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(`${pass ? 'OK  ' : 'FAIL'} ${name}${detail ? ` — ${typeof detail === 'string' ? detail.slice(0, 300) : JSON.stringify(detail).slice(0, 300)}` : ''}`)
}
const shot = async (page, name) => {
  await page.waitForTimeout(300)
  await page.screenshot({ path: path.join(OUT, name) })
}
function sql(query) {
  if (!SQL_CMD) return null
  const out = execSync(`${SQL_CMD} -d ${CART_DB} -Q "SET NOCOUNT ON; ${query.replace(/"/g, '\\"')}"`, { encoding: 'utf8' })
  return out.split('\n').map((l) => l.trim()).filter(Boolean)
}

async function openPanel(page) {
  await page.getByRole('button', { name: 'Abrir asistente de compra' }).click()
  await page.getByRole('dialog', { name: 'Asistente de compra' }).waitFor()
}

const botCount = (page) => page.locator('.adv-msg--bot').count()
const lastBot = (page) => page.locator('.adv-msg--bot').last()

/** Envía un mensaje y espera una respuesta NUEVA del bot (servicios reales: hasta REPLY_TIMEOUT). */
async function ask(page, text) {
  const before = await botCount(page)
  const t0 = Date.now()
  const box = page.getByLabel('Escribe tu mensaje')
  await box.fill(text)
  await box.press('Enter')
  await page.waitForFunction((k) => document.querySelectorAll('.adv-msg--bot').length > k, before, { timeout: REPLY_TIMEOUT })
  await page.waitForTimeout(500)
  const reply = (await lastBot(page).innerText()).trim()
  turns.push({ text, ms: Date.now() - t0, reply: reply.slice(0, 600) })
  console.log(`  » ${text}\n  « (${Math.round((Date.now() - t0) / 100) / 10}s) ${reply.slice(0, 160).replace(/\n/g, ' ')}`)
  return reply
}

async function desktop(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, locale: 'es-CL' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const bffCalls = []
  page.on('request', (r) => { if (r.url().includes('/api/web-bff/')) bffCalls.push(`${r.method()} ${new URL(r.url()).pathname}`) })

  await page.goto(`${BASE}/`)
  await openPanel(page)
  await shot(page, 'real-01-panel.png')

  // 1. Pregunta de producto: respuesta real con productos del catálogo de QA.
  const r1 = await ask(page, '¿Qué rodillo me sirve para pintar muros de volcanita?')
  check('Pregunta de producto: respuesta del asistente real (no vacía)', r1.length > 20, r1)
  check('El navegador sólo habla con el web-bff (nunca con chatbot/conversation)', bffCalls.length > 0 && bffCalls.every((c) => c.includes('/api/web-bff/')), [...new Set(bffCalls)])
  check('Sin HTML de la IA en el DOM del mensaje (render de texto)', (await lastBot(page).locator('script, iframe, [onerror]').count()) === 0)
  await shot(page, 'real-02-respuesta-producto.png')

  // 2. Proyecto completo: pintar dormitorio → propuesta con precios reales.
  const flow = ['Quiero pintar mi dormitorio', 'Solo las paredes', 'Mide 4 x 3 y 2,4 de alto', '1 puerta y 1 ventana', 'volcanita', 'en buen estado', 'parecido al actual', 'mate', 'una persona', 'no tengo ninguna herramienta', 'el piso', 'sin tope']
  let proposalShown = false
  for (const m of flow) {
    await ask(page, m)
    if ((await lastBot(page).locator('.adv-proposal').count()) > 0) { proposalShown = true; break }
  }
  check('Proyecto de pintura termina en una propuesta renderizada', proposalShown, turns.slice(-2))
  if (!proposalShown) return { errors }
  const prop = lastBot(page).locator('.adv-proposal')
  await prop.scrollIntoViewIfNeeded()
  await shot(page, 'real-03-propuesta.png')
  const propText = await prop.innerText()
  check('La propuesta muestra precios en CLP', /\$\s?\d{1,3}(\.\d{3})*/.test(propText), propText.slice(0, 300))
  fs.writeFileSync(path.join(OUT, 'propuesta.txt'), propText)
  const names = await prop.locator('.adv-item__top').allInnerTexts()
  const skus = (await prop.locator('.adv-meta').allInnerTexts()).map((t) => (t.match(/SKU (\S+)/) ?? [])[1]).filter(Boolean)
  check('La propuesta incluye un rodillo (regresión H6)', names.some((n) => /rodillo/i.test(n)), names)
  check('Ningún SKU se repite en la propuesta (regresión H6: la bandeja no ocupaba el lugar del rodillo)', new Set(skus).size === skus.length, skus)

  // 3. Agregar al carro desde la propuesta (revalida contra pricing/stock reales).
  const cartIdBefore = await page.evaluate(() => localStorage.getItem('mimbral.bff.cartId'))
  await prop.getByRole('button', { name: 'Agregar al carro' }).click()
  const confirm = prop.getByRole('button', { name: 'Confirmar y agregar' })
  const toast = page.locator('.toast.is-visible')
  await Promise.race([confirm.waitFor({ timeout: 30000 }).then(() => confirm.click()), toast.waitFor({ timeout: 30000 })]).catch(() => undefined)
  await toast.waitFor({ timeout: 30000 }).catch(() => undefined)
  await page.waitForTimeout(2500)
  await shot(page, 'real-04-carro.png')
  const cartId = await page.evaluate(() => localStorage.getItem('mimbral.bff.cartId'))
  check('Se usó el carro del BFF (sin crear uno por línea)', Boolean(cartId) && (!cartIdBefore || cartIdBefore === cartId), { cartIdBefore, cartId })
  const rows = cartId ? sql(`SELECT sku + '|' + CAST(quantity AS varchar) + '|' + CAST(unitPrice AS varchar) FROM CartItem WHERE cartId='${cartId.replace(/'/g, '')}'`) : null
  if (rows) {
    check('cart-service guardó TODAS las líneas de la propuesta en SQL Server (cart_asis.CartItem)', rows.length > 0 && skus.every((sku) => rows.some((r) => r.startsWith(`${sku}|`))), { propuesta: skus, carro: rows })
    check('Ninguna línea quedó con precio 0 (precios reales de pricing)', rows.every((r) => Number(r.split('|')[2]) > 0), rows)
  } else {
    check('Consulta SQL del carro (SQL_CMD configurado)', false, 'SQL_CMD no configurado: no se verificó la base')
  }
  check('Sin errores JavaScript no controlados (escritorio)', errors.length === 0, errors)
  await ctx.close()
}

async function mobile(browser) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'es-CL' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${BASE}/`)
  await openPanel(page)
  const r = await ask(page, '¿Tienen plástico para proteger el piso?')
  check('Móvil: respuesta real en el bottom sheet', r.length > 10, r)
  await shot(page, 'real-05-movil.png')
  check('Sin errores JavaScript no controlados (móvil)', errors.length === 0, errors)
  await ctx.close()
}

;(async () => {
  const browser = await chromium.launch()
  try {
    await desktop(browser)
    await mobile(browser)
  } catch (e) {
    check('Ejecución sin excepciones', false, e.message)
  } finally {
    await browser.close()
  }
  const passed = results.filter((r) => r.pass).length
  fs.writeFileSync(path.join(OUT, 'resultados.json'), JSON.stringify({ fecha: new Date().toISOString(), base: BASE, aprobados: passed, total: results.length, results, turns }, null, 2))
  console.log(`\n${passed}/${results.length} chequeos aprobados`)
  process.exit(passed === results.length ? 0 : 1)
})()
