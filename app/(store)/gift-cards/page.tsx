import { getStorefrontPage } from '@/cms/storefront.server'
import CmsPageView from '@/cms/render/CmsPageView'

/** Gift Cards. Contenido desde el CMS (se refresca cada 30 minutos). */
export const revalidate = 1800

export default async function Page() {
  const page = await getStorefrontPage('/gift-cards')
  return <CmsPageView page={page} />
}
