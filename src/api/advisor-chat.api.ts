/**
 * Chat del asistente de compra vía web-bff (`/chat/*`).
 *
 * El navegador nunca habla con chatbot-service ni con conversation-service:
 * el BFF emite un token de chat firmado (HMAC) ligado al DUEÑO de la sesión y
 * fija el tenant del lado servidor. El dueño lo deriva el BFF de lo mismo que
 * ya manda `webBffRequest` en cada llamada:
 *   - cliente logueado → claims del JWT (`authorization: Bearer …`) → `c:<id>`
 *   - invitado         → `x-session-id` (sesión anónima del navegador) → `g:<hash>`
 * Si el dueño cambia (login/logout) o el token vence, el BFF responde 401 y
 * abrimos una sesión nueva.
 *
 * Contrato (web-bff-service/src/modules/advisor-chat):
 *   POST /chat/sessions                → { chatToken, expiresAt }
 *   POST /chat/messages     (202)      → { accepted, duplicate }   x-chat-token
 *   GET  /chat/messages?after=ISO      → { status, messages[] }    x-chat-token
 *   POST /chat/proposals/revalidate    → Revalidation              x-chat-token
 *   POST /chat/proposals/feedback      → { ok }                    x-chat-token
 *
 * No hay streaming: el BFF no expone SSE ni WebSocket para este canal. La
 * respuesta del bot la escribe conversation-service de forma asíncrona (outbox
 * → chatbot → ready-to-send) y el navegador la lee por polling.
 */
import { webBffRequest } from './web-bff.client'
import { getToken } from '@/lib/auth'
import { sessionId } from '@/lib/session'
import type { BffError } from '@/lib/errors'
import type { PageContext } from '@/components/advisor/advisor.types'

/** sessionStorage: el chat de invitado dura lo que la pestaña/sesión del navegador. */
const TOKEN_KEY = 'mimbral.advisor.chat'
/** Tamaño de página de conversation-service (MAX_POLL). */
export const POLL_PAGE_SIZE = 50

interface StoredToken {
  token: string
  expiresAt: string
  /** A quién pertenece el token (pista local; el BFF es quien valida). */
  owner: string
}

export type ChatSender = 'customer' | 'bot' | 'agent'
export type ChatStatus = 'bot' | 'human' | 'closed' | 'new'

export interface ChatMessage {
  id: string
  sender: ChatSender
  text: string
  /** `metadata.advisor` tal cual llega: se sanea con `safeBlocks` al dibujar. */
  advisor: unknown
  createdAt: string
}

export interface ChatPoll {
  status: ChatStatus
  messages: ChatMessage[]
}

export interface RevalidatedLine {
  sku: string
  name: string
  quantity: number
  unitPrice: number | null
  previousUnitPrice: number | null
  priceChanged: boolean
  availability: 'available' | 'out_of_stock' | 'unknown'
  availableUnits: number | null
  ok: boolean
  issue?: 'PRICE_UNKNOWN' | 'OUT_OF_STOCK' | 'INSUFFICIENT_STOCK' | 'STOCK_UNKNOWN'
}

export interface Revalidation {
  proposalId: string
  lines: RevalidatedLine[]
  total: number
  priceChanged: boolean
  allOk: boolean
  requiresConfirmation: boolean
}

/* --------------------------------------------------------------- dueño */

/**
 * Pista del dueño actual, solo para no reutilizar un token de invitado después
 * de ingresar (o viceversa). Se lee el `sub` del JWT sin verificarlo: no es un
 * control de seguridad (eso lo hace el BFF), solo evita un 401 seguro.
 */
function currentOwnerHint(): string {
  const jwt = getToken()
  if (jwt) {
    try {
      const payload = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as Record<string, unknown>
      const id = payload.sub ?? payload.customerId ?? payload.usuarioId
      if (id !== undefined && id !== null) return `c:${String(id)}`
    } catch {
      /* token opaco: se usa una huella corta */
    }
    return `c:${jwt.slice(-16)}`
  }
  return `g:${sessionId()}`
}

function readToken(): StoredToken | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredToken
    if (!parsed?.token || parsed.owner !== currentOwnerHint()) return null
    // Margen de 1 minuto para no mandar un token a punto de vencer.
    return new Date(parsed.expiresAt).getTime() - Date.now() > 60_000 ? parsed : null
  } catch {
    return null
  }
}

/** true si hay una conversación guardada para este dueño (recuperable al recargar). */
export function hasStoredChat(): boolean {
  return readToken() !== null
}

export function resetChatSession(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    /* sin storage */
  }
}

let inflight: Promise<string> | null = null

async function token(forceNew = false): Promise<{ token: string; fresh: boolean }> {
  const stored = forceNew ? null : readToken()
  if (stored) return { token: stored.token, fresh: false }
  // Un solo POST /chat/sessions aunque haya llamadas concurrentes.
  inflight ??= webBffRequest<{ chatToken: string; expiresAt: string }>('/chat/sessions', { method: 'POST' })
    .then((s) => {
      try {
        sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ token: s.chatToken, expiresAt: s.expiresAt, owner: currentOwnerHint() }))
      } catch {
        /* sin storage: el token vive solo en memoria de esta llamada */
      }
      return s.chatToken
    })
    .finally(() => {
      inflight = null
    })
  return { token: await inflight, fresh: true }
}

/** Avisado cuando el BFF rechazó el token y se abrió una sesión nueva. */
type SessionListener = () => void
const listeners = new Set<SessionListener>()
export function onChatSessionRenewed(fn: SessionListener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

const isAuthError = (e: unknown) => {
  const s = (e as Partial<BffError>)?.status
  return s === 401 || s === 403
}

/** Ejecuta con el token de chat; si venció o cambió el dueño, abre una sesión nueva y reintenta una vez. */
async function withToken<T>(call: (chatToken: string) => Promise<T>): Promise<T> {
  const first = await token()
  try {
    return await call(first.token)
  } catch (e) {
    if (!isAuthError(e) || first.fresh) throw e
    // Si otra llamada concurrente ya renovó la sesión, se usa esa (no se abre otra).
    const current = readToken()
    if (current && current.token !== first.token) return call(current.token)
    resetChatSession()
    const renewed = await token(true)
    listeners.forEach((fn) => fn())
    return call(renewed.token)
  }
}

/* ----------------------------------------------------------- endpoints */

/** Id idempotente por mensaje (`^[A-Za-z0-9_-]{8,64}$`): un reintento no duplica. */
export function newClientMessageId(): string {
  const b = crypto.getRandomValues(new Uint8Array(12))
  return `cm_${Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')}`
}

export function sendChatMessage(text: string, clientMessageId: string, pageContext?: PageContext) {
  return withToken((t) =>
    webBffRequest<{ accepted: boolean; duplicate: boolean }>('/chat/messages', {
      method: 'POST',
      body: { text, clientMessageId, ...(pageContext ? { pageContext } : {}) },
      headers: { 'x-chat-token': t },
    }),
  )
}

export function pollChat(after?: string, signal?: AbortSignal) {
  return withToken((t) =>
    webBffRequest<ChatPoll>('/chat/messages', { query: { after }, headers: { 'x-chat-token': t }, signal }),
  )
}

/**
 * Historial completo de la sesión guardada (al recargar la página). El BFF
 * devuelve como máximo 50 mensajes por llamada, ordenados por fecha: se pagina
 * con `after` = fecha del último recibido.
 */
export async function loadHistory(signal?: AbortSignal, maxPages = 6): Promise<ChatPoll> {
  let after: string | undefined
  let status: ChatStatus = 'new'
  const all: ChatMessage[] = []
  for (let page = 0; page < maxPages; page++) {
    const res = await pollChat(after, signal)
    status = res.status
    all.push(...res.messages)
    if (res.messages.length < POLL_PAGE_SIZE) break
    after = res.messages[res.messages.length - 1].createdAt
  }
  return { status, messages: all }
}

export function revalidateProposal(proposalId: string, items: { sku: string; quantity: number }[]) {
  return withToken((t) =>
    webBffRequest<Revalidation>('/chat/proposals/revalidate', {
      method: 'POST',
      body: { proposalId, items },
      headers: { 'x-chat-token': t },
    }),
  )
}

export function proposalFeedback(proposalId: string, accepted: boolean, removedSkus?: string[], reason?: string) {
  return withToken((t) =>
    webBffRequest<{ ok: boolean }>('/chat/proposals/feedback', {
      method: 'POST',
      body: { proposalId, accepted, ...(removedSkus?.length ? { removedSkus: removedSkus.slice(0, 50) } : {}), ...(reason ? { reason: reason.slice(0, 300) } : {}) },
      headers: { 'x-chat-token': t },
    }),
  )
}

/** Mensaje para el cliente según el error del BFF (sin detalles técnicos). */
export function chatErrorMessage(e: unknown): string {
  const err = e as Partial<BffError>
  if (err?.status === 429) return 'Estás enviando mensajes muy seguido. Espera un momento y vuelve a intentarlo.'
  if (err?.status === 404 || err?.code === 'BFF_DISABLED') return 'El asistente no está disponible en este momento.'
  if (err?.status === 0 || err?.code === 'NETWORK_ERROR' || err?.code === 'TIMEOUT') return 'Sin conexión con el asistente. Revisa tu conexión e intenta de nuevo.'
  if (err?.status === 401 || err?.status === 403) return 'Tu sesión de chat venció. Vuelve a enviar tu mensaje.'
  return 'No pudimos comunicarnos con el asistente. Intenta de nuevo en un momento.'
}
