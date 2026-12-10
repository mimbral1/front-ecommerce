import { getStorefrontPage } from '@/cms/storefront.server'
import CmsPageView from '@/cms/render/CmsPageView'

/** /legal muestra los Términos y condiciones (como hoy). Contenido desde el CMS. */
export const revalidate = 1800

export default async function Page() {
  const page = await getStorefrontPage('/legal/terminos')
  return <CmsPageView page={page} />
}
