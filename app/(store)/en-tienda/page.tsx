import { getStorefrontPage } from '@/cms/storefront.server'
import CmsPageView from '@/cms/render/CmsPageView'

/** Modo en tienda. Contenido desde el CMS (se refresca cada 30 minutos). */
export const revalidate = 1800

export default async function Page() {
  const page = await getStorefrontPage('/en-tienda')
  return <CmsPageView page={page} />
}
