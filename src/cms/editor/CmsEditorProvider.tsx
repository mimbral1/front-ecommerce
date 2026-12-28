'use client'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import type { StorefrontPage } from '../blocks'
import { CmsEditorContext, type CmsEditorValue } from './context'
import CmsEditorOverlay, { type ScrollRequest } from './CmsEditorOverlay'
import {
  EDITOR_QUERY_PARAM,
  STORE_FEATURES,
  STORE_SOURCE,
  editorOrigins,
  normalizeSlug,
  parseOmsMessage,
  type EditorAction,
  type EditorAudience,
  type EditorMenu,
  type StoreMessage,
} from './protocol'

/** Origen de quien enmarca la tienda, si el navegador lo informa y está permitido. */
function knownParentOrigin(allowed: string[]): string | null {
  const ancestor = window.location.ancestorOrigins?.[0]
  if (ancestor) return allowed.includes(ancestor) ? ancestor : null
  try {
    const referrer = document.referrer ? new URL(document.referrer).origin : ''
    return allowed.includes(referrer) ? referrer : null
  } catch {
    return null
  }
}

/** ¿Pidió el OMS el modo editor y puede tenerlo? (`?cms-editor=1`, en iframe, origen permitido). */
function editorRequested(allowed: string[]): boolean {
  if (new URLSearchParams(window.location.search).get(EDITOR_QUERY_PARAM) !== '1') return false
  if (window.parent === window) return false
  if (!allowed.length) return false
  // Si el navegador dice quién enmarca la tienda, tiene que ser un origen permitido.
  const ancestor = window.location.ancestorOrigins?.[0]
  return !ancestor || allowed.includes(ancestor)
}

/**
 * Modo editor de la tienda (protocolo editor visual v1): el front OMS abre
 * la tienda real dentro de un iframe con `?cms-editor=1` y edita sus bloques.
 *
 * Fuera del modo editor no hace nada: no escucha mensajes, no marca el DOM y
 * no monta la sobrecapa, así que la tienda se dibuja igual que siempre. Se
 * decide en el navegador después de hidratar, para que el HTML del servidor
 * sea el mismo con o sin editor.
 */
export default function CmsEditorProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [active, setActive] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, StorefrontPage>>({})
  const [audience, setAudience] = useState<EditorAudience | null>(null)
  const [menu, setMenu] = useState<EditorMenu | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [scrollRequest, setScrollRequest] = useState<ScrollRequest | null>(null)
  const [pageSlug, setPageSlug] = useState<string | null>(null)

  const allowedRef = useRef<string[]>([])
  /** Origen del OMS: el que informa el navegador o el del último mensaje válido. */
  const targetRef = useRef<string | null>(null)
  const pagesRef = useRef<{ page?: StorefrontPage; site?: StorefrontPage }>({})
  const lastReadyRef = useRef('')

  useEffect(() => {
    const allowed = editorOrigins()
    if (!editorRequested(allowed)) return
    allowedRef.current = allowed
    targetRef.current = knownParentOrigin(allowed)
    setActive(true)
  }, [])

  /** Envía al OMS; nunca con '*': a su origen o, mientras no se sepa, a cada origen permitido. */
  const post = useCallback((message: StoreMessage) => {
    const targets = targetRef.current ? [targetRef.current] : allowedRef.current
    for (const origin of targets) window.parent.postMessage(message, origin)
  }, [])

  const registerPage = useCallback<CmsEditorValue['registerPage']>((kind, page) => {
    pagesRef.current[kind] = page
    if (kind === 'page') setPageSlug(normalizeSlug(page.slug))
    return () => {
      if (pagesRef.current[kind] !== page) return
      delete pagesRef.current[kind]
      if (kind === 'page') setPageSlug(null)
    }
  }, [])

  // Mensajes del OMS: sólo de la ventana que enmarca y de un origen permitido.
  useEffect(() => {
    if (!active) return
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return
      if (!allowedRef.current.includes(event.origin)) return
      const message = parseOmsMessage(event.data)
      if (!message) return
      targetRef.current = event.origin
      switch (message.type) {
        case 'draft':
          setDrafts((prev) => ({ ...prev, [message.page.slug]: message.page }))
          break
        case 'select':
          setSelectedId(message.sectionId)
          if (message.sectionId) setScrollRequest({ sectionId: message.sectionId })
          break
        case 'audience':
          setAudience(message.audience)
          break
        case 'menu':
          setMenu(message.menu)
          break
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [active])

  // `ready` al montar en modo editor y otra vez si cambia la ruta (o la página dibujada).
  useEffect(() => {
    if (!active) return
    const timer = window.setTimeout(() => {
      const page = pagesRef.current.page
      const path = window.location.pathname
      const slug = page ? normalizeSlug(page.slug) : null
      const key = `${path}|${slug ?? ''}`
      if (key === lastReadyRef.current) return
      lastReadyRef.current = key
      post({ source: STORE_SOURCE, type: 'ready', path, slug, features: STORE_FEATURES })
    }, 0)
    return () => window.clearTimeout(timer)
  }, [active, pathname, pageSlug, post])

  const onSelect = useCallback((sectionId: string) => {
    setSelectedId(sectionId)
    post({ source: STORE_SOURCE, type: 'select', sectionId })
  }, [post])

  const onAction = useCallback((action: EditorAction, sectionId: string) => {
    post({ source: STORE_SOURCE, type: 'action', action, sectionId })
  }, [post])

  /** Tipo de bloque de una sección (para la etiqueta de la sobrecapa). */
  const typeOf = useCallback((sectionId: string): string | undefined => {
    const pages = [...Object.values(drafts), pagesRef.current.page, pagesRef.current.site]
    for (const page of pages) {
      const section = page?.sections.find((s) => s.id === sectionId)
      if (section) return section.type
    }
    return undefined
  }, [drafts])

  const value = useMemo<CmsEditorValue>(
    () => ({ active, drafts, audience, menu, registerPage }),
    [active, drafts, audience, menu, registerPage],
  )

  return (
    <CmsEditorContext.Provider value={value}>
      {children}
      {active && (
        <CmsEditorOverlay
          // Con el menú abierto encima, el contorno del bloque taparía el menú.
          selectedId={menu?.open ? null : selectedId}
          scrollRequest={scrollRequest}
          layoutKey={value}
          typeOf={typeOf}
          onSelect={onSelect}
          onAction={onAction}
        />
      )}
    </CmsEditorContext.Provider>
  )
}
