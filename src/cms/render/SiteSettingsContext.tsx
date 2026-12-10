'use client'
import { createContext, useContext, type ReactNode } from 'react'
import type { BlockDataByType, BlockType, StorefrontPage } from '../blocks'
import { BUNDLED_PAGES, SITE_PATH } from '../paginas'
import { useAudience, useEditorPage } from '../editor/context'
import { isVisibleFor } from './visibility'

/**
 * Configuración del sitio (encabezado y pie): página `/_sitio` del CMS.
 * El layout de la tienda la lee en el servidor y la entrega aquí. Fuera del
 * provider (carro, checkout, 404, SPA de Vite) se usa la copia incluida.
 * En modo editor, si el OMS mandó un borrador de `/_sitio`, se usa ése.
 */
const SiteSettingsContext = createContext<StorefrontPage>(BUNDLED_PAGES[SITE_PATH])

export function SiteSettingsProvider({ page, children }: { page: StorefrontPage; children: ReactNode }) {
  const value = useEditorPage(page, 'site')
  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>
}

export function useSiteSettings(): StorefrontPage {
  return useContext(SiteSettingsContext)
}

/** Primer bloque visible de ese tipo en la configuración del sitio, con su id (o undefined). */
export function useSiteSection<T extends BlockType>(type: T): { id?: string; data: BlockDataByType[T] } | undefined {
  const site = useSiteSettings()
  const { mode, hasSession } = useAudience()
  const section = site.sections
    .filter((s) => s.type === type)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .find((s) => isVisibleFor(s.data?.visibility, mode, hasSession))
  return section ? { id: section.id, data: section.data as unknown as BlockDataByType[T] } : undefined
}

/** Primer bloque visible de ese tipo en la configuración del sitio (o undefined). */
export function useSiteBlock<T extends BlockType>(type: T): BlockDataByType[T] | undefined {
  return useSiteSection(type)?.data
}
