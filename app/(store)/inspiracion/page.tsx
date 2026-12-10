import { getStorefrontPage } from '@/cms/storefront.server'
import CmsPageView from '@/cms/render/CmsPageView'

/** Inspiración. Contenido desde el CMS (se refresca cada 30 minutos). */
export const revalidate = 1800

export default async function Page() {
  const page = await getStorefrontPage('/inspiracion')
  return <CmsPageView page={page} />
}
