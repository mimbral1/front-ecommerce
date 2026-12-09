import type { Metadata } from 'next'
import { fetchCategoryPage } from '@/api/category.api'
import { LISTING_PAGE_SIZE, categoryPageToListing } from '@/api/listing.api'
import type { BffCategoryPage } from '@/api/types'
import { FALLBACK_METADATA, JsonLd, bffSeoToMetadata } from '@/lib/seo-next'
import CategoryPage from '@/views/CategoryPage'

/** Categoría/PLP (F2+F3): head SSR por URL + body sembrado con los productos reales. */
export const revalidate = 180

interface Params {
  params: { slug: string }
}

async function getPage(slug: string): Promise<BffCategoryPage | null> {
  try {
    // Misma página que pide el navegador sin filtros (de a 20): se reutiliza tal cual.
    return await fetchCategoryPage(slug, LISTING_PAGE_SIZE)
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const page = await getPage(params.slug)
  return page ? bffSeoToMetadata(page.seo, `/categoria/${params.slug}`) : FALLBACK_METADATA
}

export default async function Page({ params }: Params) {
  const page = await getPage(params.slug)
  const initialListing = page ? categoryPageToListing(page) : undefined
  // Categoría del catálogo (nombre, subcategorías, ruta y total) para la vista.
  const initialCategory = page
    ? {
        name: page.category.name,
        slug: page.category.slug,
        subcategories: page.subcategories ?? [],
        breadcrumbs: page.breadcrumbs ?? [],
        total: page.total,
      }
    : undefined
  return (
    <>
      <JsonLd data={page?.seo?.structuredData} />
      <CategoryPage initialListing={initialListing} initialCategory={initialCategory} />
    </>
  )
}
