'use client'
import { createContext, useContext, type ReactNode } from 'react'
import type { HomeResult } from '@/hooks/useBffHome'

/**
 * Datos de la página que dibujan los bloques dinámicos:
 *  - `home`: la portada del BFF (banners, vitrinas y productos) que hoy usa la
 *    home (`useBffHome(initialHome)`); sólo existe en la portada.
 *  - `replacePage`: un bloque puede reemplazar la página completa (p. ej. la
 *    confirmación de la solicitud de crédito, que hoy ocupa toda la página).
 */
export interface CmsPageData {
  home?: HomeResult
  replacePage?: (node: ReactNode) => void
}

const CmsPageDataContext = createContext<CmsPageData>({})

export function CmsPageDataProvider({ value, children }: { value: CmsPageData; children: ReactNode }) {
  return <CmsPageDataContext.Provider value={value}>{children}</CmsPageDataContext.Provider>
}

export function useCmsPageData(): CmsPageData {
  return useContext(CmsPageDataContext)
}
