import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useLocation } from '@/nav'
import { useCart } from '@/context/CartContext'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { MAX_TEXT, useAdvisorChat } from '@/hooks/useAdvisorChat'
import type { ChatMessage } from '@/api/advisor-chat.api'
import Icon from '../Icon'
import AdvisorBlocks from './AdvisorBlocks'
import { buildPageContext, proposalIdOf, safeBlocks, type AdvisorBlock } from './advisor.types'

const SHARE_CART_KEY = 'mimbral.advisor.shareCart'

/** Sugerencias iniciales según la página (solo texto que envía el cliente). */
function suggestionsFor(type: string): string[] {
  switch (type) {
    case 'product':
      return ['¿Cuánto necesito de este producto?', '¿Qué más necesito para instalarlo?', '¿Hay alternativas más económicas?']
    case 'cart':
      return ['¿Me falta algo para mi proyecto?', '¿Dónde está mi pedido?']
    default:
      return ['Quiero pintar mi pieza', 'Quiero instalar cerámica en el baño', '¿Dónde está mi pedido?']
  }
}

interface RenderedMessage {
  message: ChatMessage
  blocks: AdvisorBlock[]
  /** Última propuesta vista hasta este mensaje (para revalidar cart_action). */
  proposalId?: string
}

/**
 * Asistente de compra flotante: botón (reutiliza `.chatfab`) + panel. En móvil
 * es un bottom sheet a casi toda la altura; en escritorio, un panel anclado
 * abajo a la derecha. Habla solo con el web-bff (`/chat/*`) por polling.
 */
export default function AdvisorWidget() {
  const { pathname, search } = useLocation()
  const { lines } = useCart()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [shareCart, setShareCart] = useState(() => {
    try {
      return sessionStorage.getItem(SHARE_CART_KEY) === '1'
    } catch {
      return false
    }
  })
  const panelRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const fabRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const panelId = useId()

  const pageContext = useCallback(() => buildPageContext(pathname, search, lines, shareCart), [pathname, search, lines, shareCart])
  const chat = useAdvisorChat(open, pageContext)

  const rendered: RenderedMessage[] = useMemo(() => {
    let proposalId: string | undefined
    return chat.messages.map((m) => {
      const blocks = m.sender === 'bot' ? safeBlocks(m.advisor) : []
      proposalId = proposalIdOf(blocks) ?? proposalId
      return { message: m, blocks, proposalId }
    })
  }, [chat.messages])

  const lastBotIndex = rendered.map((r) => r.message.sender).lastIndexOf('bot')
  const lastReply = [...chat.messages].reverse().find((m) => m.sender !== 'customer')
  const pageType = buildPageContext(pathname, search).type
  const human = chat.status === 'human'
  const closed = chat.status === 'closed'

  // Bloqueo de scroll de fondo en móvil + posición del Toast mientras el panel está abierto.
  useEffect(() => {
    document.body.classList.toggle('advisor-open', open)
    return () => document.body.classList.remove('advisor-open')
  }, [open])

  // Auto-scroll al final cuando llega algo nuevo.
  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [chat.messages.length, chat.pending.length, chat.waiting, open])

  const close = useCallback(() => {
    setOpen(false)
    // El botón vuelve a mostrarse en el siguiente render: el foco regresa a él.
    requestAnimationFrame(() => fabRef.current?.focus())
  }, [])

  const submit = (text: string) => {
    if (!text.trim()) return
    void chat.send(text)
    setDraft('')
    inputRef.current?.focus()
  }

  const toggleShareCart = () => {
    setShareCart((v) => {
      try {
        sessionStorage.setItem(SHARE_CART_KEY, v ? '0' : '1')
      } catch {
        /* sin storage */
      }
      return !v
    })
  }

  return (
    <>
      <button
        ref={fabRef}
        type="button"
        className="chatfab adv-fab"
        aria-label="Abrir asistente de compra"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        hidden={open}
        onClick={() => setOpen(true)}
      >
        <Icon name="chat" />
      </button>
      {open && (
        <AdvisorPanel panelRef={panelRef} inputRef={inputRef} onClose={close}>
          <div className="adv-overlay" onClick={close} aria-hidden="true" />
          <section ref={panelRef} id={panelId} className="adv-panel" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
            <div className="adv-panel__grip" aria-hidden="true" />
            <header className="adv-panel__head">
              <span className="adv-panel__avatar" aria-hidden="true">
                <Icon name={human ? 'headset' : 'sparkle'} />
              </span>
              <div className="adv-panel__title">
                <strong id={titleId}>Asistente de compra</strong>
                <small>{human ? 'Te atiende un ejecutivo de Mimbral' : closed ? 'Conversación cerrada' : 'Te ayudo a elegir y calcular materiales'}</small>
              </div>
              {(chat.messages.length > 0 || chat.pending.length > 0) && (
                <button type="button" className="adv-icon-btn" aria-label="Nueva conversación" title="Nueva conversación" onClick={chat.restart}>
                  <Icon name="plus" />
                </button>
              )}
              <button type="button" className="adv-icon-btn" aria-label="Cerrar asistente" onClick={close}>
                <Icon name="close" />
              </button>
            </header>

            <div className="adv-panel__list" ref={listRef} role="log" aria-live="off" aria-label="Conversación" aria-busy={chat.historyLoading}>
              {chat.historyLoading && <p className="adv-note adv-center">Recuperando tu conversación…</p>}
              {chat.notice && (
                <p className="adv-notice" role="status">
                  {chat.notice}
                </p>
              )}
              {!chat.historyLoading && chat.messages.length === 0 && chat.pending.length === 0 && (
                <div className="adv-welcome">
                  <p>
                    {pageType === 'product'
                      ? 'Hola, pregúntame por este producto o cuéntame tu proyecto. Por ejemplo:'
                      : 'Hola, cuéntame qué proyecto tienes o qué necesitas. Por ejemplo:'}
                  </p>
                  <div className="adv-chips">
                    {suggestionsFor(pageType).map((s) => (
                      <button key={s} type="button" className="adv-chip" disabled={chat.unavailable} onClick={() => submit(s)}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {rendered.map(({ message: m, blocks, proposalId }, i) => (
                <div key={m.id} className={`adv-msg adv-msg--${m.sender}`}>
                  {m.sender === 'agent' && <span className="adv-msg__who">Ejecutivo Mimbral</span>}
                  {m.text && <p className="adv-bubble">{m.text}</p>}
                  {blocks.length > 0 && (
                    <AdvisorBlocks
                      blocks={blocks}
                      messageText={m.text}
                      interactive={i === lastBotIndex && !chat.waiting && !human && !closed}
                      onAnswer={submit}
                      proposalId={proposalId}
                    />
                  )}
                </div>
              ))}
              {chat.pending.map((m) => (
                <div key={m.clientId} className="adv-msg adv-msg--customer">
                  {m.failed ? (
                    <button type="button" className="adv-bubble adv-bubble--failed" onClick={() => void chat.send(m.text, m.clientId)}>
                      {m.text}
                      <small>No enviado · toca para reintentar</small>
                    </button>
                  ) : (
                    <p className="adv-bubble adv-bubble--pending">
                      {m.text}
                      <span className="sr-only"> (enviando)</span>
                    </p>
                  )}
                </div>
              ))}
              {chat.waiting && (
                <div className="adv-typing" role="status">
                  <span className="adv-typing__dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span className="adv-typing__label">{human ? 'Esperando al ejecutivo…' : 'El asistente está preparando tu respuesta…'}</span>
                </div>
              )}
              {chat.timedOut && (
                <div className="adv-notice adv-notice--warn" role="status">
                  <p>{human ? 'El ejecutivo aún no responde.' : 'El asistente está tardando más de lo habitual.'} Seguiremos revisando cada cierto tiempo.</p>
                  <button type="button" className="btn btn--ghost btn--xs" onClick={chat.keepWaiting}>
                    Revisar ahora
                  </button>
                </div>
              )}
            </div>

            {/* Región viva: anuncia solo la última respuesta (no todo el panel). */}
            <div className="sr-only" aria-live="polite" aria-atomic="true">
              {lastReply ? `${lastReply.sender === 'agent' ? 'Ejecutivo' : 'Asistente'}: ${lastReply.text}` : ''}
            </div>

            {chat.error && (
              <div className="adv-error" role="alert">
                <span>{chat.error.message}</span>
                {chat.error.kind === 'network' && !chat.error.onSend && (
                  <button type="button" className="adv-link" onClick={chat.retry}>
                    Reintentar
                  </button>
                )}
                {chat.error.kind !== 'unavailable' && (
                  <button type="button" className="adv-icon-btn adv-icon-btn--sm" aria-label="Descartar aviso" onClick={chat.dismissError}>
                    <Icon name="close" />
                  </button>
                )}
              </div>
            )}

            <form
              className="adv-panel__input"
              onSubmit={(e) => {
                e.preventDefault()
                submit(draft)
              }}
            >
              <label htmlFor={`${panelId}-input`} className="sr-only">
                Escribe tu mensaje
              </label>
              <textarea
                id={`${panelId}-input`}
                ref={inputRef}
                rows={1}
                value={draft}
                maxLength={MAX_TEXT}
                disabled={chat.unavailable}
                placeholder={chat.unavailable ? 'Asistente no disponible' : 'Escribe tu mensaje'}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  // Enter envía; Shift+Enter agrega una línea.
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    submit(draft)
                  }
                }}
              />
              <button type="submit" className="btn btn--primary adv-send" disabled={!draft.trim() || chat.unavailable} aria-label="Enviar mensaje">
                <Icon name="chevron" />
              </button>
            </form>
            <div className="adv-panel__foot">
              <label className="adv-share">
                <input type="checkbox" checked={shareCart} onChange={toggleShareCart} />
                <span>Considerar lo que ya tengo en el carro</span>
              </label>
              <p className="adv-legal">Las cantidades son estimaciones con datos del catálogo. Revisa tu carro antes de pagar.</p>
            </div>
          </section>
        </AdvisorPanel>
      )}
    </>
  )
}

/** Monta el foco atrapado (Tab cíclico, Escape cierra, foco vuelve al botón). */
function AdvisorPanel({
  panelRef,
  inputRef,
  onClose,
  children,
}: {
  panelRef: RefObject<HTMLElement>
  inputRef: RefObject<HTMLElement>
  onClose: () => void
  children: ReactNode
}) {
  useFocusTrap(panelRef, onClose, inputRef)
  return <div className="adv-root">{children}</div>
}
