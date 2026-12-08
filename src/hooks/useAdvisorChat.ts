import { useCallback, useEffect, useRef, useState } from 'react'
import {
  chatErrorMessage,
  hasStoredChat,
  loadHistory,
  newClientMessageId,
  onChatSessionRenewed,
  pollChat,
  resetChatSession,
  sendChatMessage,
  type ChatMessage,
  type ChatStatus,
} from '@/api/advisor-chat.api'
import type { BffError } from '@/lib/errors'
import type { PageContext } from '@/components/advisor/advisor.types'

/** Polling mientras se espera respuesta: 1 s, 1,6 s, 2,6 s … tope 6 s. */
const FAST_START_MS = 1000
const FAST_FACTOR = 1.6
const FAST_MAX_MS = 6000
/** Con un ejecutivo humano atendiendo, las respuestas llegan sin aviso. */
const HUMAN_POLL_MS = 5000
/** Panel abierto sin nada pendiente. */
const IDLE_POLL_MS = 15000
/** Tras fallas de red: 2 s, 4 s, 8 s … tope 30 s. */
const ERROR_MAX_MS = 30000
/** Sin respuesta del asistente en este tiempo → aviso de demora. */
export const REPLY_TIMEOUT_MS = 60000
export const MAX_TEXT = 1000

export interface PendingMessage {
  clientId: string
  text: string
  failed?: boolean
}

export type ChatErrorKind = 'network' | 'rate' | 'unavailable' | 'other'
export interface ChatError {
  kind: ChatErrorKind
  message: string
  /** El error vino de un envío (el mensaje queda para reintentar). */
  onSend?: boolean
}

function classify(e: unknown, onSend = false): ChatError {
  const err = e as Partial<BffError>
  const kind: ChatErrorKind =
    err?.status === 429 ? 'rate' : err?.status === 404 || err?.code === 'BFF_DISABLED' ? 'unavailable' : err?.status === 0 ? 'network' : 'other'
  return { kind, message: chatErrorMessage(e), onSend }
}

/**
 * Estado y transporte del chat del asistente (polling contra web-bff).
 *
 * - Sin token guardado no se crea sesión hasta el primer mensaje (abrir el
 *   panel no genera conversaciones vacías).
 * - Con token guardado (recarga de página) se recupera el historial completo.
 * - Tras enviar: polling rápido con backoff hasta que llega respuesta, o aviso
 *   de demora a los 60 s (se sigue revisando a ritmo lento).
 * - Errores: red → backoff exponencial; 429 → aviso; 401/403 → el cliente API
 *   abre una sesión nueva y reintenta; 404 → asistente no disponible.
 */
export function useAdvisorChat(open: boolean, pageContext: () => PageContext) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [pending, setPending] = useState<PendingMessage[]>([])
  const [status, setStatus] = useState<ChatStatus>('new')
  const [waitingSince, setWaitingSince] = useState<number | null>(null)
  const [timedOut, setTimedOut] = useState(false)
  const [error, setError] = useState<ChatError | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)

  const lastAt = useRef<string | undefined>(undefined)
  const hasSession = useRef(false)
  const historyLoaded = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const running = useRef(false)
  const rerun = useRef(false)
  const failures = useRef(0)
  const fastAttempt = useRef(0)
  const openRef = useRef(open)
  const statusRef = useRef(status)
  const waitingRef = useRef(waitingSince)
  const unavailable = useRef(false)
  const pageContextRef = useRef(pageContext)
  openRef.current = open
  statusRef.current = status
  waitingRef.current = waitingSince
  pageContextRef.current = pageContext

  const merge = useCallback((incoming: ChatMessage[]) => {
    if (!incoming.length) return
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id))
      return [...prev, ...incoming.filter((m) => m && typeof m.id === 'string' && !seen.has(m.id))]
    })
    const newest = incoming.reduce<string | undefined>((acc, m) => (!acc || m.createdAt > acc ? m.createdAt : acc), lastAt.current)
    lastAt.current = newest
    // El eco local se reemplaza por el mensaje del cliente ya registrado.
    const customerTexts = incoming.filter((m) => m.sender === 'customer').map((m) => m.text)
    if (customerTexts.length) {
      setPending((p) => {
        const left = [...customerTexts]
        return p.filter((m) => {
          if (m.failed) return true
          const i = left.indexOf(m.text)
          if (i === -1) return true
          left.splice(i, 1)
          return false
        })
      })
    }
    if (incoming.some((m) => m.sender !== 'customer')) {
      setWaitingSince(null)
      setTimedOut(false)
    }
  }, [])

  const schedule = useCallback((ms: number) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void tickRef.current(), ms)
  }, [])

  const nextDelay = (): number => {
    if (failures.current > 0) return Math.min(2000 * 2 ** (failures.current - 1), ERROR_MAX_MS)
    const since = waitingRef.current
    if (since !== null && Date.now() - since < REPLY_TIMEOUT_MS) {
      const d = Math.min(FAST_START_MS * FAST_FACTOR ** fastAttempt.current, FAST_MAX_MS)
      fastAttempt.current += 1
      return d
    }
    return statusRef.current === 'human' ? HUMAN_POLL_MS : IDLE_POLL_MS
  }

  const tick = async (): Promise<void> => {
    if (!openRef.current || !hasSession.current || unavailable.current) return
    if (running.current) {
      rerun.current = true
      return
    }
    running.current = true
    try {
      const res = await pollChat(lastAt.current)
      failures.current = 0
      setError((e) => (e && !e.onSend ? null : e))
      setStatus(res.status)
      merge(Array.isArray(res.messages) ? res.messages : [])
    } catch (e) {
      failures.current += 1
      const err = classify(e)
      if (err.kind === 'unavailable') unavailable.current = true
      setError(err)
    } finally {
      running.current = false
    }
    const since = waitingRef.current
    if (since !== null && Date.now() - since >= REPLY_TIMEOUT_MS) setTimedOut(true)
    if (!openRef.current || unavailable.current) return
    if (rerun.current) {
      rerun.current = false
      schedule(0)
    } else {
      schedule(nextDelay())
    }
  }
  const tickRef = useRef(tick)
  tickRef.current = tick

  /** Revisar ya (tras enviar o al pedir "seguir esperando"). */
  const kick = useCallback(() => {
    fastAttempt.current = 0
    clearTimeout(timer.current)
    void tickRef.current()
  }, [])

  // Si el BFF rechazó el token (vencido / cambió el dueño) se abrió otra sesión.
  useEffect(
    () =>
      onChatSessionRenewed(() => {
        lastAt.current = undefined
        setMessages([])
        setStatus('new')
        setNotice('Tu conversación anterior venció o cambió tu sesión, así que empezamos una nueva.')
      }),
    [],
  )

  // Abrir el panel: recuperar historial (si hay sesión guardada) y empezar a revisar.
  useEffect(() => {
    if (!open) {
      clearTimeout(timer.current)
      return
    }
    let cancelled = false
    const start = async () => {
      if (!historyLoaded.current && hasStoredChat()) {
        historyLoaded.current = true
        hasSession.current = true
        setHistoryLoading(true)
        try {
          const res = await loadHistory()
          if (cancelled) return
          setStatus(res.status)
          merge(res.messages)
          // Recargó mientras el asistente preparaba una respuesta: se sigue esperando.
          const last = res.messages[res.messages.length - 1]
          if (last?.sender === 'customer' && Date.now() - new Date(last.createdAt).getTime() < REPLY_TIMEOUT_MS) {
            setWaitingSince(Date.now())
            waitingRef.current = Date.now()
          }
        } catch (e) {
          if (!cancelled) {
            const err = classify(e)
            if (err.kind === 'unavailable') unavailable.current = true
            setError(err)
          }
        } finally {
          if (!cancelled) setHistoryLoading(false)
        }
      }
      if (!cancelled) kick()
    }
    void start()
    return () => {
      cancelled = true
      clearTimeout(timer.current)
    }
  }, [open, merge, kick])

  useEffect(() => () => clearTimeout(timer.current), [])

  const send = useCallback(
    async (raw: string, retryId?: string) => {
      const text = raw.trim().slice(0, MAX_TEXT)
      if (!text || unavailable.current) return
      const clientId = retryId ?? newClientMessageId()
      setPending((p) => [...p.filter((m) => m.clientId !== clientId), { clientId, text }])
      setNotice(null)
      try {
        await sendChatMessage(text, clientId, pageContextRef.current())
        hasSession.current = true
        historyLoaded.current = true
        setError(null)
        failures.current = 0
        const now = Date.now()
        waitingRef.current = now
        setWaitingSince(now)
        setTimedOut(false)
        kick()
      } catch (e) {
        const err = classify(e, true)
        if (err.kind === 'unavailable') unavailable.current = true
        setPending((p) => p.map((m) => (m.clientId === clientId ? { ...m, failed: true } : m)))
        setError(err)
      }
    },
    [kick],
  )

  /** "Seguir esperando" tras el aviso de demora. */
  const keepWaiting = useCallback(() => {
    const now = Date.now()
    waitingRef.current = now
    setWaitingSince(now)
    setTimedOut(false)
    kick()
  }, [kick])

  /** Empezar de cero (descarta el token: el historial anterior queda en el servidor). */
  const restart = useCallback(() => {
    resetChatSession()
    hasSession.current = false
    lastAt.current = undefined
    unavailable.current = false
    failures.current = 0
    clearTimeout(timer.current)
    setMessages([])
    setPending([])
    setStatus('new')
    setWaitingSince(null)
    setTimedOut(false)
    setError(null)
    setNotice(null)
  }, [])

  return {
    messages,
    pending,
    status,
    waiting: waitingSince !== null && !timedOut,
    timedOut,
    error,
    notice,
    historyLoading,
    unavailable: error?.kind === 'unavailable',
    send,
    retry: kick,
    keepWaiting,
    restart,
    dismissError: () => setError(null),
  }
}
