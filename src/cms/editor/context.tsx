'use client'
import { createContext, useContext, useEffect } from 'react'
import { useApp } from '@/context/AppContext'
import type { BlockMode, StorefrontPage } from '../blocks'
import { SITE_PATH } from '../paginas'
import { SECTION_ATTR, normalizeSlug, type EditorAudience, type EditorMenu } from './protocol'

/**
 * Estado del modo editor que leen los bloques de la tienda. Fuera del modo
 * editor (o sin proveedor: carro, checkout, SPA de Vite) vale `INACTIVE` y
 * todo se dibuja exactamente igual que sin editor.
 */
export interface CmsEditorValue {
  active: boolean
  /** Borradores recibidos del OMS, por slug normalizado. */
  drafts: Readonly<Record<string, StorefrontPage>>
  /** Audiencia elegida en el OMS (null = la sesión real). */
  audience: EditorAudience | null
  /** Vista previa del menú de navegación que pidió el OMS (null = no la pidió). */
  menu: EditorMenu | null
  /** La página dibujada (`page`) o el encabezado/pie (`site`) se anuncian al editor. */
  registerPage: (kind: 'page' | 'site', page: StorefrontPage) => () => void
}

const noop = () => () => {}

export const INACTIVE: CmsEditorValue = { active: false, drafts: {}, audience: null, menu: null, registerPage: noop }

export const CmsEditorContext = createContext<CmsEditorValue>(INACTIVE)

export function useCmsEditor(): CmsEditorValue {
  return useContext(CmsEditorContext)
}

export type SectionMark = { [SECTION_ATTR]?: string }

const NO_MARK: SectionMark = {}

/**
 * Marca de la raíz de un bloque (`data-cms-section`). Sólo en modo editor:
 * fuera de él devuelve `{}` y el HTML queda igual que siempre.
 */
export function useSectionMark(sectionId: string | undefined): SectionMark {
  const { active } = useCmsEditor()
  return active && sectionId ? { [SECTION_ATTR]: sectionId } : NO_MARK
}

/**
 * Modo y sesión con que se evalúa la visibilidad de bloques e ítems: en modo
 * editor, la audiencia que eligió el OMS (si mandó una); si no, la real.
 */
export function useAudience(): { mode: BlockMode; hasSession: boolean } {
  const { mode, customer } = useApp()
  const { active, audience } = useCmsEditor()
  if (active && audience) return { mode: audience.mode, hasSession: audience.session === 'customer' }
  return { mode, hasSession: Boolean(customer) }
}

/**
 * Página que se dibuja: la del borrador si el OMS mandó una con el mismo
 * slug (`/_sitio` para el encabezado y el pie); si no, o fuera del modo
 * editor, la publicada.
 */
export function useEditorPage(page: StorefrontPage, kind: 'page' | 'site' = 'page'): StorefrontPage {
  const { active, drafts, registerPage } = useCmsEditor()
  useEffect(() => (active ? registerPage(kind, page) : undefined), [active, registerPage, kind, page])
  if (!active) return page
  return drafts[kind === 'site' ? SITE_PATH : normalizeSlug(page.slug)] ?? page
}
