import StoreShell from '../StoreShell'
import { fetchNavigation } from '@/api/navigation.api'
import type { BffNavigation } from '@/api/types'
import { CategoryTreeProvider } from '@/context/CategoryTreeContext'
import { getSiteSettings } from '@/cms/storefront.server'
import { SiteSettingsProvider } from '@/cms/render/SiteSettingsContext'
import CmsEditorProvider from '@/cms/editor/CmsEditorProvider'

/**
 * El árbol de categorías del catálogo y el menú de navegación del CMS se leen en el servidor (BFF, que lo tiene
 * cacheado en Redis) para que el header, la barra de categorías y la portada
 * salgan ya con las categorías reales en el HTML. Se revalida cada 10 minutos.
 *
 * Los textos y enlaces del encabezado y del pie vienen del CMS (página
 * `/_sitio`); `getSiteSettings` nunca lanza (BFF → última versión guardada →
 * copia incluida).
 *
 * `CmsEditorProvider`: modo editor visual (el front OMS abre la tienda en un
 * iframe con `?cms-editor=1`); fuera de ese modo la tienda queda igual.
 */
export const revalidate = 600

async function getNavigation(): Promise<BffNavigation | null> {
  try {
    const nav = await fetchNavigation()
    return nav.categoryTree?.length ? nav : null
  } catch {
    return null
  }
}

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [nav, site] = await Promise.all([getNavigation(), getSiteSettings()])
  return (
    <CategoryTreeProvider initial={nav?.categoryTree} initialMenu={nav?.menu?.items}>
      <CmsEditorProvider>
        <SiteSettingsProvider page={site}>
          <StoreShell>{children}</StoreShell>
        </SiteSettingsProvider>
      </CmsEditorProvider>
    </CategoryTreeProvider>
  )
}
