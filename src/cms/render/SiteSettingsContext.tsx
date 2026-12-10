'use client'
import { createContext, useContext, type ReactNode } from 'react'
import { useApp } from '@/context/AppContext'
import type { BlockDataByType, BlockType, StorefrontPage } from '../blocks'
import { BUNDLED_PAGES, SITE_PATH } from '../paginas'
import { isVisibleFor } from './visibility'

/**
 * Configuración del sitio (encabezado y pie): página `/_sitio` del CMS.
 * El layout de la tienda la lee en el servidor y la entrega aquí. Fuera del
 * provider (carro, checkout, 404, SPA de Vite) se usa la copia incluida.
 */
const SiteSettingsContext = createContext<StorefrontPage>(BUNDLED_PAGES[SITE_PATH])

export function SiteSettingsProvider({ page, children }: { page: StorefrontPage; children: ReactNode }) {
  return <SiteSettingsContext.Provider value={page}>{children}</SiteSettingsContext.Provider>
}

export function useSiteSettings(): StorefrontPage {
  return useContext(SiteSettingsContext)
}

/** Primer bloque visible de ese tipo en la configuración del sitio (o undefined). */
export function useSiteBlock<T extends BlockType>(type: T): BlockDataByType[T] | undefined {
  const site = useSiteSettings()
  const { mode, customer } = useApp()
  const hasSession = Boolean(customer)
  const section = site.sections
    .filter((s) => s.type === type)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .find((s) => isVisibleFor(s.data?.visibility, mode, hasSession))
  return section?.data as unknown as BlockDataByType[T] | undefined
}
