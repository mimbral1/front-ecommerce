import { useEffect, useMemo, useState } from 'react'
import type { Product } from '@/types'
import type { BffHome } from '@/api/types'
import { isBffEnabled } from '@/api/web-bff.client'
import { cardToProduct } from '@/api/adapters'
import { fetchProductCards } from '@/api/product.api'
import { products as localProducts } from '@/data/products'
import type { HomeResult } from './useBffHome'

/** SKUs válidos del bloque, sin repetidos (en el editor puede llegar incompleto). */
export function cleanSkus(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return []
  const skus = value.map((s) => String(s ?? '').trim()).filter(Boolean)
  return [...new Set(skus)].slice(0, max)
}

/** Lo que ya trajo la portada: SKU → producto, o null si el BFF no lo encontró. */
function fromHome(home: BffHome | null | undefined): Map<string, Product | null> {
  const known = new Map<string, Product | null>()
  for (const s of home?.sections ?? []) {
    if (!s.products) continue
    for (const sku of cleanSkus(s.data?.skus, Infinity)) if (!known.has(sku)) known.set(sku, null)
    for (const c of s.products) known.set(c.sku, cardToProduct(c))
  }
  return known
}

export interface SkuProducts {
  /** Los productos encontrados, en el orden de `skus`. */
  products: Product[]
  loading: boolean
  /** El BFF no respondió por los que faltan. */
  failed: boolean
}

/**
 * Productos elegidos por SKU. Primero los que ya vienen en la portada; los que
 * falten (otra página, o un borrador del editor) se piden a
 * `GET /products/cards`. Sin BFF, el catálogo local. Un SKU que no existe se
 * omite: nunca se rellena con otro producto.
 */
export function useSkuProducts(skus: string[], home?: HomeResult): SkuProducts {
  const live = isBffEnabled()
  const known = useMemo(() => fromHome(home?.home), [home?.home])
  const [fetched, setFetched] = useState<ReadonlyMap<string, Product | null>>(new Map())
  const [failedKey, setFailedKey] = useState('')

  const missing = live ? skus.filter((s) => !known.has(s) && !fetched.has(s)) : []
  const missingKey = missing.join(',')
  const waitingHome = Boolean(home?.loading)

  useEffect(() => {
    if (!missingKey || waitingHome) return
    const wanted = missingKey.split(',')
    let cancelled = false
    fetchProductCards(wanted)
      .then((items) => {
        if (cancelled) return
        const bySku = new Map(items.map((p) => [p.sku, p]))
        setFailedKey('')
        setFetched((prev) => new Map([...prev, ...wanted.map((s) => [s, bySku.get(s) ?? null] as const)]))
      })
      .catch(() => {
        if (!cancelled) setFailedKey(missingKey)
      })
    return () => {
      cancelled = true
    }
  }, [missingKey, waitingHome])

  const failed = missingKey !== '' && failedKey === missingKey
  const find = (sku: string) =>
    live ? known.get(sku) ?? fetched.get(sku) : localProducts.find((p) => p.sku === sku)
  return {
    products: skus.map(find).filter((p): p is Product => Boolean(p)),
    loading: missingKey !== '' && !failed,
    failed,
  }
}
