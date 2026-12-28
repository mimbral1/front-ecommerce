/** Ficha de producto (`GET /products/:slug`) y tarjetas por SKU (`GET /products/cards`). */
import type { Product } from '@/types'
import { webBffRequest } from './web-bff.client'
import { cardToProduct, detailToProduct } from './adapters'
import { registerProducts } from './registry'
import type { BffProductCard, BffProductDetail } from './types'

/** Detalle crudo del BFF (imágenes, specs, precio, stock, promos, SEO…). */
export function fetchProductDetailRaw(slugOrSku: string): Promise<BffProductDetail> {
  return webBffRequest<BffProductDetail>(`/products/${encodeURIComponent(slugOrSku)}`)
}

/** Ficha completa adaptada al tipo del front. */
export async function fetchProductDetail(slugOrSku: string): Promise<Product> {
  const detail = await fetchProductDetailRaw(slugOrSku)
  const item = detailToProduct(detail)
  registerProducts([item])
  return item
}

/**
 * Tarjetas de los SKUs pedidos, en ese orden. El BFF omite los que no están en
 * el catálogo, así que pueden volver menos.
 */
export async function fetchProductCards(skus: string[]): Promise<Product[]> {
  if (!skus.length) return []
  const cards = await webBffRequest<BffProductCard[]>('/products/cards', { query: { skus: skus.join(',') } })
  const items = (cards ?? []).map((c) => cardToProduct(c))
  registerProducts(items)
  return items
}
