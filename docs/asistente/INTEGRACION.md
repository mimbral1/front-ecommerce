# Asistente de compra (chat del asesor) — integración en front-ecommerce

> Estado: integrado y verificado **contra un stub del BFF** (no contra servicios
> reales). Toda la evidencia de este documento viene del stub
> `docs/asistente/verificacion/stub-bff.mjs`; lo que falta probar con el stack
> real está en la sección 9.

## 1. Qué es y dónde vive

Un chat flotante que conversa con el asesor de proyectos de Mimbral
(chatbot-service) **solo a través del web-bff** (`/api/web-bff/chat/*`). El
bot responde con texto y con *bloques* estructurados (calculadoras, propuesta de
materiales, fichas de producto, estado de pedidos, etc.) que el front dibuja con
sus propios componentes.

| Pieza | Archivo |
| --- | --- |
| Cliente HTTP del chat (token, endpoints, historial, errores) | `src/api/advisor-chat.api.ts` |
| Estado + polling con backoff, timeout, reintentos | `src/hooks/useAdvisorChat.ts` |
| Foco atrapado reutilizable (también lo usa `BottomSheet`) | `src/hooks/useFocusTrap.ts` |
| Botón flotante + panel (bottom sheet en móvil) | `src/components/advisor/AdvisorWidget.tsx` |
| Despacho de bloques + entradas (options/number/dimensions/counts) + informativos | `src/components/advisor/AdvisorBlocks.tsx` |
| Fichas, comparación, respuestas rápidas, `cart_action` | `src/components/advisor/AdvisorProducts.tsx` |
| Propuesta (alternativas, cantidades, total, agregar con revalidación) | `src/components/advisor/ProposalView.tsx` |
| Postventa: `order_status`, `case_status`, `order_lookup` (legacy) | `src/components/advisor/AdvisorOrder.tsx` |
| Tipos del contrato + saneamiento | `src/components/advisor/advisor.types.ts` |
| Flag de entorno | `src/lib/env.ts` (`isAdvisorChatEnabled`) |
| Montaje | `src/components/Layout.tsx` |
| Estilos (tokens del design system, prefijo `adv-`) | `src/index.css` (al final) |

Base: el parche `Microservicios/docs/asesor-proyectos/front-ecommerce-asesor.patch`
(hecho sobre un fork antiguo, base `48086ef`). Se portó a mano al código actual:
mismas ideas, pero con los patrones de hoy (`@/nav`, `webBffRequest`,
`CartContext`, `ProductImage`, `QuantityStepper`, `Toast`, foco compartido con
`BottomSheet`) y con los bloques nuevos de postventa.

### ¿Qué shell se usa en producción?

**La SPA de Vite.** El único workflow de despliegue (`.github/workflows/deploy.yml`)
ejecuta `npm run build` (Vite) y publica `dist/` en GitHub Pages (con
`HashRouter`). El directorio `app/` es el cascarón Next de la migración en
curso (`docs/PLAN-MIGRACION-NEXTJS.md`, fases F1–F3); no lo despliega ningún
workflow. Ambos shells renderizan el mismo `src/components/Layout.tsx` (Next lo
hace vía `app/StoreShell.tsx`), así que el widget se monta **una sola vez en
`Layout`** y queda activo en los dos. Verificado: `npm run build:next` compila y
el widget funciona en `next start` (captura `next-01-ficha-asistente.png`).

Carro (`/carro`) y checkout están fuera del `Layout` a propósito (foco en
comprar), así que ahí no aparece el asistente.

## 2. Arquitectura y flujo

```
Navegador (widget)
  │  POST /api/web-bff/chat/sessions            → { chatToken, expiresAt }
  │  POST /api/web-bff/chat/messages  (202)      x-chat-token + pageContext
  │  GET  /api/web-bff/chat/messages?after=ISO   x-chat-token   ← polling
  │  POST /api/web-bff/chat/proposals/revalidate x-chat-token
  │  POST /api/web-bff/chat/proposals/feedback   x-chat-token
  ▼
web-bff-service  (modules/advisor-chat)
  · deriva el DUEÑO: JWT del cliente (claims sub/customerId/usuarioId) o x-session-id de invitado
  · firma/verifica el token de chat (HMAC, ligado al dueño); tenant desde su config
  · rate limit por sesión de chat (WEB_CHAT_MESSAGES_PER_MINUTE, 20 por defecto)
  ▼
conversation-service  /api/conversation/web-chat/messages  (canal WEB_CHAT)
  · recordInbound → outbox conversation.message.received → chatbot-service
  · la respuesta del bot se graba como mensaje saliente con metadata.advisor
  ▼
GET /chat/messages devuelve messages[] = { id, sender, text, advisor, createdAt }
                    advisor = metadata.advisor del mensaje del bot (bloques v1)
```

El navegador nunca ve credenciales de servicio ni ids internos de conversación.

### Streaming

**No hay streaming en este camino.** web-bff no expone SSE ni WebSocket para el
chat (el propio servicio lo documenta: *"no hay WebSocket; el navegador consulta
(polling) los mensajes nuevos"*), y la respuesta no se produce dentro de la
request: el POST solo registra el mensaje (202) y el bot responde de forma
asíncrona a través del outbox de conversation-service. No hay tokens parciales
que reenviar, así que el widget no simula escritura progresiva: muestra un
indicador de "preparando tu respuesta" y hace polling.

## 3. Contrato (leído del código de web-bff)

Todas las respuestas usan el sobre del BFF `{ success, data }` / `{ success:false, code, message, statusCode }`
(lo desenvuelve `webBffRequest`). Headers que ya envía `webBffRequest` en cada
llamada y que el BFF usa para el dueño: `authorization: Bearer <JWT>` (si hay
token) y `x-session-id`.

| Endpoint | Body / query | Respuesta | Errores relevantes |
| --- | --- | --- | --- |
| `POST /chat/sessions` | — | `{ chatToken, expiresAt }` | 404 si `WEB_CHAT_ENABLED=false` o secreto < 32 |
| `POST /chat/messages` | `{ text (1..1000), clientMessageId (^[A-Za-z0-9_-]{8,64}$), pageContext? }` | 202 `{ accepted, duplicate }` | 401 token inválido/vencido/otro dueño, 429 |
| `GET /chat/messages` | `?after=<ISO>` | `{ status: bot\|human\|closed\|new, messages[] }` (máx. 50, orden ascendente, `createdAt > after`) | 401, 400 `after` inválido |
| `POST /chat/proposals/revalidate` | `{ proposalId, items: [{ sku, quantity 1..999 }] (1..50) }` | `{ proposalId, lines[], total, priceChanged, allOk, requiresConfirmation }` | 400 SKU fuera de la propuesta, 404 sin conversación |
| `POST /chat/proposals/feedback` | `{ proposalId, accepted, removedSkus?, reason? }` | `{ ok }` | — |

`pageContext` (DTO `PageContextDto`): `type` ∈ home/category/search/product/cart/other,
`sku`, `category` (≤80), `query` (≤120) y `cartItems` (≤50, solo si el cliente
marca "Considerar lo que ya tengo en el carro"). Nunca identidad ni precios.

## 4. Sesión, identidad y continuidad

- **Token de chat en `sessionStorage`** (`mimbral.advisor.chat`), con `expiresAt`
  y una *pista de dueño* (`c:<sub del JWT>` o `g:<x-session-id>`). Si la pista no
  calza (el cliente ingresó o salió) el token no se reutiliza y se crea otro.
  La pista no es un control de seguridad: el BFF es quien valida el dueño.
- **Abrir el panel no crea sesión**: el `POST /chat/sessions` ocurre con el primer mensaje.
- **Recarga**: si hay token guardado, al abrir se recupera el historial completo
  con `GET /chat/messages` paginando de a 50 (`after` = fecha del último).
  Si el último mensaje es del cliente y tiene menos de 60 s, se sigue esperando.
- **Cliente logueado**: no hay helper nuevo; `webBffRequest` ya manda el
  `Bearer` de `lib/auth` y el BFF deriva el dueño de los claims del JWT.
- **401/403** (token vencido o de otro dueño): el cliente API descarta el token,
  abre una sesión nueva, reintenta una vez y el panel avisa "empezamos una nueva".
  Si una llamada concurrente ya renovó, se usa esa (no se abren dos).
- "Nueva conversación" (botón +) descarta el token local; el historial anterior
  queda en el servidor.

## 5. Polling, espera y errores

| Situación | Comportamiento |
| --- | --- |
| Esperando respuesta | polling 1 s → ×1,6 → tope 6 s; indicador "El asistente está preparando tu respuesta…" (`role=status`) |
| Sin respuesta en 60 s | aviso "está tardando más de lo habitual" + botón "Revisar ahora"; se sigue revisando cada 15 s |
| Ejecutivo humano (`status=human`) | polling cada 5 s, cabecera "Te atiende un ejecutivo de Mimbral" |
| Panel abierto sin pendientes | cada 15 s; panel cerrado: sin polling |
| Red caída / timeout | aviso "Sin conexión…" con "Reintentar"; backoff 2 s, 4 s… tope 30 s |
| 429 | aviso "Estás enviando mensajes muy seguido…"; el mensaje queda marcado "No enviado · toca para reintentar" (mismo `clientMessageId`, idempotente) |
| 401/403 | sesión nueva automática (ver §4) |
| 404 (chat apagado en el BFF) | "El asistente no está disponible", entrada deshabilitada, sin polling |

## 6. Bloques (`metadata.advisor`, versión 1)

Antes de dibujar, `safeBlocks` exige `version === 1`, descarta tipos desconocidos
y bloques sin la forma mínima (p. ej. una `proposal` sin `id`/`options`).
**Todo texto se renderiza como texto** (React lo escapa): no hay
`dangerouslySetInnerHTML` ni se interpreta HTML/markdown del modelo (verificado
con un mensaje con `<img onerror>`, `[enlace](javascript:…)` y `**negrita**`).

| Bloque | Cómo se muestra |
| --- | --- |
| `text` | ya va en la burbuja del mensaje; solo se dibuja si el mensaje vino sin texto |
| `options` | chips (simple) o selección múltiple + "Listo"; "No sé / omitir" si `allowSkip` |
| `number_input` | campo con unidad y rango; envía `"<valor> <unidad>"` |
| `dimensions_input` | largo/ancho/alto (m) + "¿Ya sabes los m²?" si `allowKnownArea` |
| `counts_input` | un `QuantityStepper` por variable; envía `"1 puertas y 2 ventanas"` |
| `warning` | nota ámbar con ícono |
| `materials_summary` | resumen (solo claves conocidas, con etiqueta) + **supuestos** |
| `proposal` | pestañas de alternativas (flechas ←/→), ítems por grupo con imagen real, SKU, stock, "¿Por qué?"/cálculo, cantidad editable, quitar/incluir, "Total a agregar", advertencias y vacíos; **Agregar al carro** revalida primero |
| `product_cards` | imagen real (`imageUrl`), marca, nombre enlazado a `/producto/:sku`, stock, motivo, promociones, marcas de "por confirmar", precio tal cual (lista tachada solo si viene mayor), cantidad + "Agregar al carro" |
| `comparison` | tabla con precio, stock y atributos (desplazable) |
| `quick_replies` | chips que envían el `message` |
| `cart_action` | líneas + total + "revisado a las HH:MM"; al hacer clic revalida contra la última propuesta de la conversación y agrega |
| `order_status` | pedidos con estado, "requiere atención", entregas parciales ("Parte 1 de 2"), fecha, courier, N° de seguimiento y enlace `https` con `target=_blank rel="noopener noreferrer"` |
| `case_status` | reclamo/devolución, estado, pedido y próximos pasos |
| `confirm_request` | resumen + **Confirmar** (envía `confirmMessage`) / **Cancelar** (envía `cancelMessage`) |
| `human_handoff` | aviso claro: "Un ejecutivo de Mimbral continuará esta conversación… aquí mismo" |
| `specialists` | "Te responde X con apoyo de Y" |
| `sources` | lista plegable "Fuentes consultadas"; la fuente se muestra como texto, **nunca** como enlace |
| `palette` | muestras de color (solo `#rgb/#rrggbb`), nombre, rol y enlace a la ficha si trae producto |
| `order_lookup` (legacy) | el front consulta `/orders` con la sesión del cliente; sin sesión pide ingresar |
| otro tipo | se ignora |

Las entradas interactivas (calculadoras, opciones, respuestas rápidas,
confirmación) solo funcionan en el **último** mensaje del bot y no mientras se
espera respuesta ni con un ejecutivo atendiendo.

Precios: `null` → "Precio no disponible" (nunca $0 ni un precio calculado). No
se usa `PriceTag` porque en modo Empresas aplica tramos por volumen y descuento
corporativo locales, lo que mostraría un precio distinto al recibido.

Enlaces: la ficha se arma con el SKU y la ruta del front (`/producto/:sku`, la
misma de `ProductCard`), nunca con la `url` que manda el backend. Imágenes:
solo `https:` o del mismo origen de la página. Seguimiento: solo `https:`.

## 7. Agregar al carro

- Siempre por clic del cliente, a través de `useCart().add` (el `CartContext`
  existente), que espeja a cart-service vía BFF (`POST /cart`, `POST /cart/:id/items`).
  No hay un carro nuevo.
- Antes de agregar, el producto se registra en `api/registry` (si no estaba) para
  que el carro y el `Toast` lo resuelvan por SKU.
- **Propuesta y `cart_action`**: `POST /chat/proposals/revalidate` con la selección
  (SKU + cantidad editada). Si `requiresConfirmation` (cambió precio, sin stock,
  stock insuficiente, sin precio) se muestra qué cambió y el total actualizado, y
  se agrega solo con "Confirmar y agregar", únicamente las líneas `ok`. Después
  se envía `feedback` (aceptada + SKUs no agregados).
- `cart_action` sin propuesta en el historial cargado: se agrega con los precios
  del bloque (el bot ya revalidó al generarlo, `revalidatedAt`).
- Nunca se agregan: precio nulo, sin stock, "sujeto a consulta comercial", ni
  cantidades "por confirmar" que el cliente no fijó.
- Arreglo incluido: `ensureCart()` (`src/api/cart.api.ts`) ahora comparte una
  sola creación en curso. Antes, agregar varias líneas a la vez creaba un carrito
  por línea en cart-service (lo detectó esta verificación: 3× `POST /cart`).

## 8. Configuración

| Variable | Dónde | Efecto |
| --- | --- | --- |
| `VITE_BFF_URL` / `NEXT_PUBLIC_WEB_BFF_URL` | front | requisito: sin BFF no hay asistente |
| `VITE_ADVISOR_CHAT_ENABLED=true` / `NEXT_PUBLIC_ADVISOR_CHAT_ENABLED=true` | front | enciende el widget |
| `WEB_CHAT_ENABLED=true`, `WEB_CHAT_TOKEN_SECRET` (≥32), `WEB_CHAT_TENANT`, `WEB_CHAT_TOKEN_TTL_SECONDS`, `WEB_CHAT_MESSAGES_PER_MINUTE`, credenciales de conversation/chatbot | web-bff | el chat existe en el BFF |

Con cualquiera de las dos llaves del front ausente, `Layout` muestra el botón de
ayuda original (`a.chatfab`) y el código del asistente no se monta. Con el BFF
apagado para el chat (404) el widget se declara no disponible.

En desarrollo, `vite.config.ts` y `next.config.mjs` ya hacen proxy de
`/api/web-bff` a `BFF_PROXY_TARGET` (por defecto `http://localhost:3080`).

## 9. Verificación (con **stub del BFF**, no servicios reales)

Entorno: Node 22, Chromium de Playwright (sin `playwright install`).

```bash
npm run typecheck                     # OK
npm run build                         # OK (aviso de chunk > 500 kB preexistente)
NEXT_PUBLIC_WEB_BFF_URL=/api/web-bff NEXT_PUBLIC_ADVISOR_CHAT_ENABLED=true npm run build:next   # OK
# el repo no tiene suite de tests (no hay script "test")

node docs/asistente/verificacion/stub-bff.mjs 3080                                  # STUB DEL BFF
VITE_BFF_URL=/api/web-bff VITE_ADVISOR_CHAT_ENABLED=true npx vite --port 5173      # asistente encendido
VITE_BFF_URL=/api/web-bff npx vite --port 5174                                     # flag apagado
node docs/asistente/verificacion/verify-widget.cjs                                 # 53/53 chequeos OK
```

El stub imita el contrato leído del código (sobre, token ligado al dueño, 401,
`after`, máx. 50, 202, respuesta asíncrona ~1,5 s, 429, revalidación que rechaza
SKUs ajenos a la propuesta) y sirve un carro mínimo. Los endpoints de catálogo
que no implementa responden con el sobre de error, así el front cae a sus datos
de maqueta como ante una caída del BFF. Resultado detallado:
`docs/asistente/evidencia/resultados.json`.

Qué se verificó (escritorio 1366×768 y móvil iPhone 13 390×664, `deviceScaleFactor` 1):

- Apertura con foco en el campo; Tab cíclico dentro del panel (40 tabs); Escape
  cierra y devuelve el foco al botón; pestañas de alternativas con flechas;
  bottom sheet a todo el ancho en móvil.
- Indicador de procesamiento, timeout de 60 s, 429, red caída + reintento,
  401 → sesión nueva, historial recuperado tras recargar.
- Todas las calculadoras envían su respuesta (`Muro interior`, `4 x 3,2 x 2,4 m`,
  `1 puertas y 2 ventanas`, `2 manos`).
- Propuesta: imagen real, precio nulo → "Precio no disponible", enlace
  `#/producto/STUB-PINT-001`, cantidad editada viaja a `revalidate`, cambio de
  precio exige reconfirmar, **nada entra al carro antes de confirmar**, sellador
  sin cantidad y bandeja sin stock no se agregan.
- Carro: `localStorage['mimbral.cart']` (estado del `CartContext`) actualizado,
  `POST /cart` (uno solo) y `POST /cart/:id/items` observados en el stub, Toast
  visible y la página `/carro` del front muestra los productos.
- `cart_action` revalida vía `/chat/proposals/revalidate` antes de agregar.
- Postventa: entrega parcial, enlace de seguimiento `rel="noopener noreferrer"`,
  URL `javascript:` descartada, `confirm_request` envía `confirmMessage`,
  `case_status`.
- Texto con HTML/markdown queda como texto; bloque desconocido y propuesta
  malformada se ignoran.
- Cliente logueado (JWT de prueba con `sub`): la sesión se crea con dueño
  `c:cust-42`; tras cerrar sesión no se recupera ese chat y se abre uno de invitado.
- Flag apagado: no se monta el asistente, queda el botón original.
- Consola: **0 errores/avisos propios del asistente**. Lo único registrado: los
  avisos "React Router Future Flag" (existen igual con el asistente apagado,
  medido) y los 3 "Failed to load resource" de los escenarios provocados
  (429, red cortada, 401).
- Next (`next start`): widget en `/producto/STUB-PINT-001`, `pageContext`
  `{ type: 'product', sku: 'STUB-PINT-001' }`, agregar al carro OK, sin errores.

Capturas (`docs/asistente/evidencia/`, todas contra el **stub del BFF**):

| Escritorio | Móvil |
| --- | --- |
| `escritorio-01-boton-flotante` · `02-bienvenida` · `03-procesando` · `04-opciones-especialista-advertencia` · `05-calculadora-medidas` · `06-calculadora-conteos` · `07-resumen-supuestos` · `08-propuesta` · `09-paleta-fuentes-respuestas` · `10-revalidacion-cambio-precio` · `11-agregado-toast` · `12-tarjetas-producto` · `13-comparacion` · `14-cart-action` · `15-historial-recuperado` · `16-estado-pedidos` · `17-confirmacion` · `18-estado-caso` · `19-texto-plano-bloque-desconocido` · `20-error-429` · `21-error-red` · `22-sesion-renovada-401` · `23-derivacion-ejecutivo` · `24-carro-del-front` · `25-timeout` | `movil-01-boton-flotante` · `02-bottom-sheet` · `03-procesando` · `04-calculadora` · `05-propuesta` · `06-propuesta-total` · `07-tarjetas-agregado-toast` · `08-estado-pedidos` |

Además: `next-01-ficha-asistente.png` (shell Next).

## 10. Pendiente con el stack real

1. Recorrido completo contra web-bff + conversation-service + chatbot-service
   (latencias reales del outbox/LLM: el polling y el timeout de 60 s están
   pensados para eso, pero no se midieron).
2. **Login real**: la pantalla `/ingresar` del ecommerce hoy solo guarda el
   cliente de demostración y **no obtiene un JWT** (`api/auth.api.ts` existe pero
   la UI no lo llama, por decisión de producto). Mientras sea así, el chat de un
   cliente "logueado" con las cuentas demo es, para el BFF, un chat de invitado.
   El camino con JWT quedó verificado solo con un token de prueba en el stub.
3. `order_status`, `case_status` y `confirm_request` existen como **tipos** en
   chatbot-service pero ningún código del chatbot los produce todavía (solo se
   probaron con payloads del stub).
4. Imágenes reales del catálogo: deben venir en `https`. En el stub se sirvieron
   del mismo origen (permitido por el saneamiento).
5. Revalidación con datos reales de pricing/inventory y el `400` del BFF cuando
   un `cart_action` incluye SKUs que no están en la propuesta guardada (el
   widget muestra "No pude confirmar precio y stock ahora").
6. CORS del BFF en producción si el front no va por el mismo origen/proxy
   (`x-chat-token` es un header personalizado → preflight).

## 11. Limitaciones conocidas

- Sin streaming (ver §2).
- La conversación de invitado dura lo que la sesión de la pestaña (`sessionStorage`).
- El cursor `after` del backend es estricto (`>`): dos mensajes con el mismo
  milisegundo podrían saltarse (semántica de conversation-service).
- Historial: se recuperan hasta 300 mensajes (6 páginas de 50).
- Un mensaje fallido (429/red) queda al final de la lista hasta reintentarlo.
- El rate limit del BFF es en memoria por instancia.
- El móvil se verificó con Chromium emulando iPhone 13 (no WebKit).
- El widget no aparece en `/carro` ni `/checkout` (están fuera del `Layout`).
