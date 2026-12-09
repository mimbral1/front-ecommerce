/**
 * Listados con filtros del servidor (búsqueda y categoría, mismo formato).
 * Los filtros (facetas) los calcula search-service sobre los resultados de
 * la consulta: si se busca «taladro», las marcas son las de esos taladros,
 * no las de todo el catálogo. Filtrar y paginar también ocurre en el
 * servidor, así los conteos son exactos aunque haya más de una página.
 */
import type { Product } from '@/types'
import { webBffRequest } from './web-bff.client'
import { cardToProduct } from './adapters'
import { registerProducts } from './registry'
import type { BffCategoryPage, BffFilter, BffSearchPage } from './types'

/** Productos por página (de a 20, como el resto de las listas). */
export const LISTING_PAGE_SIZE = 20

export interface ListingQuery {
  /** Valor de la faceta `brand` (como lo entrega el servidor, p. ej. «bosch»). */
  brand?: string
  /** Valor de `sortOptions` (relevance, price_asc, price_desc, newest). */
  sort?: string
  /** Página, desde 1. */
  page?: number
}

export interface ListingSort {
  value: string
  label: string
}

export interface ListingResult {
  total: number
  page: number
  pageSize: number
  products: Product[]
  filters: BffFilter[]
  sortOptions: ListingSort[]
}

/**
 * Órdenes que hoy funcionan de verdad en el servidor. En QA (09-12) el índice
 * de búsqueda no tiene precio: «Menor/Mayor precio» no ordena y el BFF pasa
 * el valor en minúscula (search-service exige mayúscula → 502). Cuando el
 * backend lo arregle, se agregan aquí y vuelve a aparecer «Ordenar por».
 */
export const WORKING_SORTS = new Set(['relevance'])

/** Orden por omisión si el servidor no informa opciones. */
export const DEFAULT_SORTS: ListingSort[] = [
  { value: 'relevance', label: 'Relevancia' },
  { value: 'price_asc', label: 'Menor precio' },
  { value: 'price_desc', label: 'Mayor precio' },
  { value: 'newest', label: 'Más nuevos' },
]

function params(query: ListingQuery) {
  return {
    brand: query.brand,
    sort: query.sort && query.sort !== 'relevance' ? query.sort : undefined,
    page: query.page && query.page > 1 ? query.page : undefined,
    pageSize: LISTING_PAGE_SIZE,
  }
}

function toListing(products: Product[], d: { total: number; page: number; pageSize: number; filters?: BffFilter[]; sortOptions?: ListingSort[] }, register = true): ListingResult {
  if (register) registerProducts(products)
  return {
    total: d.total,
    page: d.page,
    pageSize: d.pageSize,
    products,
    filters: d.filters ?? [],
    sortOptions: (d.sortOptions?.length ? d.sortOptions : DEFAULT_SORTS).filter((o) => WORKING_SORTS.has(o.value)),
  }
}

export async function fetchSearchListing(q: string, query: ListingQuery): Promise<ListingResult> {
  const d = await webBffRequest<BffSearchPage>('/search', { query: { q, ...params(query) } })
  return toListing(d.products.map((c) => cardToProduct(c)), d)
}

export async function fetchCategoryListing(slug: string, query: ListingQuery): Promise<ListingResult> {
  const d = await webBffRequest<BffCategoryPage>(`/categories/${encodeURIComponent(slug)}`, { query: params(query) })
  return toListing(d.products.map((c) => cardToProduct(c, d.category.slug)), d)
}

/** Página de categoría ya resuelta en el servidor (SSR) → listado inicial (sin registrar: corre en el servidor). */
export function categoryPageToListing(d: BffCategoryPage): ListingResult {
  return toListing(d.products.map((c) => cardToProduct(c, d.category.slug)), d, false)
}
