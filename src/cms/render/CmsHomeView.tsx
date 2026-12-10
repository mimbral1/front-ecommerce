'use client'
import { useMemo } from 'react'
import type { BffHome } from '@/api/types'
import { useAudience, useEditorPage } from '../editor/context'
import { useBffHome } from '@/hooks/useBffHome'
import type { CmsSection, StorefrontPage } from '../blocks'
import CmsBlocks from './CmsBlocks'
import { CmsPageDataProvider } from './CmsPageContext'

/** Bloques del panel de Empresas: visibles sólo para Empresas con sesión. */
function isB2BCustomerPanel(s: CmsSection): boolean {
  const v = s.data?.visibility
  return v?.mode === 'b2b' && v?.session === 'customer'
}

/**
 * Portada armada con bloques del CMS. Los bloques dinámicos (carrusel,
 * vitrinas, banners) usan la home del BFF (`useBffHome(initialHome)`, una sola
 * llamada para toda la página, sembrada desde el servidor).
 *
 * Como hoy, un cliente Empresas con sesión no ve la portada de tienda sino su
 * panel: los bloques marcados «Empresas + con sesión» reemplazan la portada
 * completa (y el resto no se muestra).
 */
export default function CmsHomeView({ page: published, initialHome }: { page: StorefrontPage; initialHome?: BffHome | null }) {
  // En modo editor, el borrador del OMS para la portada (mismo slug).
  const page = useEditorPage(published)
  const { mode, hasSession } = useAudience()
  const home = useBffHome(initialHome)
  const pageData = useMemo(() => ({ home }), [home])

  const b2bPanel = mode === 'b2b' && hasSession
  const sections = page.sections.filter((s) => isB2BCustomerPanel(s) === b2bPanel)

  return (
    <CmsPageDataProvider value={pageData}>
      <div className={b2bPanel ? 'home home--b2b' : 'home'}>
        <CmsBlocks sections={sections} />
      </div>
    </CmsPageDataProvider>
  )
}
