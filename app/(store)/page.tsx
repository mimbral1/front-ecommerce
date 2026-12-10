import type { Metadata } from 'next'
import { fetchHome } from '@/api/home.api'
import type { BffHome } from '@/api/types'
import { FALLBACK_METADATA, JsonLd, bffSeoToMetadata } from '@/lib/seo-next'
import { getStorefrontPage } from '@/cms/storefront.server'
import CmsHomeView from '@/cms/render/CmsHomeView'

/**
 * Home (F2+F3): head SSR con el bloque `seo` del BFF y BODY server-rendered —
 * la portada se arma con los bloques de la página `/` del CMS y se siembra
 * con la misma home del BFF obtenida en el servidor (banners, vitrinas y
 * productos), así el HTML inicial trae el contenido real y la hidratación
 * coincide. Se revalida cada 5 minutos porque también trae productos.
 */
export const revalidate = 300

async function getHome(): Promise<BffHome | null> {
  try {
    return await fetchHome()
  } catch {
    return null
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const home = await getHome()
  return home ? bffSeoToMetadata(home.seo, '/') : FALLBACK_METADATA
}

export default async function Page() {
  const [home, page] = await Promise.all([getHome(), getStorefrontPage('/')])
  return (
    <>
      <JsonLd data={home?.seo?.structuredData} />
      <CmsHomeView page={page} initialHome={home} />
    </>
  )
}
