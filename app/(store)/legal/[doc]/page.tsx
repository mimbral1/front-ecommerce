import { redirect } from 'next/navigation'
import { getStorefrontPage } from '@/cms/storefront.server'
import CmsPageView from '@/cms/render/CmsPageView'

/** Documentos legales, uno por página del CMS (/legal/terminos, /legal/privacidad…). */
export const revalidate = 1800

export default async function Page({ params }: { params: { doc: string } }) {
  const page = await getStorefrontPage(`/legal/${params.doc}`)
  // Documento desconocido → Términos y condiciones (como hoy).
  if (!page.sections.length) redirect('/legal/terminos')
  return <CmsPageView page={page} />
}
