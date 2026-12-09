import { useEffect, useState } from 'react'
import type { Product } from '@/types'
import { useSearchParams } from '@/nav'
import { isBffEnabled } from '@/api/web-bff.client'
import { DEFAULT_SORTS, LISTING_PAGE_SIZE, WORKING_SORTS, type ListingQuery, type ListingResult } from '@/api/listing.api'

/**
 * Filtros del listado en la URL (?marca=&orden=&pagina=): se pueden compartir
 * y el botón «atrás» del navegador los respeta.
 */
export function useListingQuery(): [ListingQuery, (patch: Partial<ListingQuery>) => void, () => void] {
  const [params, setParams] = useSearchParams()
  const query: ListingQuery = {
    brand: params.get('marca') ?? undefined,
    sort: WORKING_SORTS.has(params.get('orden') ?? '') ? params.get('orden')! : undefined,
    page: Math.max(1, Number(params.get('pagina')) || 1),
  }
  const write = (next: ListingQuery) => {
    const p = new URLSearchParams(params)
    const set = (k: string, v?: string) => (v ? p.set(k, v) : p.delete(k))
    set('marca', next.brand)
    set('orden', next.sort && next.sort !== 'relevance' ? next.sort : undefined)
    set('pagina', next.page && next.page > 1 ? String(next.page) : undefined)
    setParams(p, { replace: false })
  }
  // Cambiar un filtro u orden vuelve a la página 1; cambiar de página no toca lo demás.
  const update = (patch: Partial<ListingQuery>) =>
    write({ ...query, ...patch, page: 'page' in patch ? patch.page : 1 })
  const clear = () => write({ sort: query.sort })
  return [query, update, clear]
}

const isDefault = (q: ListingQuery) => !q.brand && (!q.sort || q.sort === 'relevance') && (q.page ?? 1) === 1

interface State {
  data?: ListingResult
  loading: boolean
  error: boolean
}

/**
 * Carga el listado del servidor para `query`. Sin BFF configurado usa
 * `fallback` (datos de ejemplo filtrados en el navegador). `initial` es el
 * listado ya resuelto en el servidor para la consulta sin filtros.
 */
export function useListing(
  key: string,
  query: ListingQuery,
  load: (q: ListingQuery) => Promise<ListingResult>,
  opts: { initial?: ListingResult; fallback?: (q: ListingQuery) => ListingResult; fallbackOnError?: boolean; enabled?: boolean } = {},
): State & { retry: () => void } {
  const { initial, fallback, fallbackOnError = false, enabled = true } = opts
  const useInitial = !!initial && isDefault(query)
  const [state, setState] = useState<State>(() =>
    useInitial ? { data: initial, loading: false, error: false } : { loading: enabled, error: false },
  )
  const [attempt, setAttempt] = useState(0)
  const deps = `${key}|${query.brand ?? ''}|${query.sort ?? ''}|${query.page ?? 1}|${attempt}`

  useEffect(() => {
    if (!enabled) { setState({ loading: false, error: false }); return }
    if (useInitial) { setState({ data: initial, loading: false, error: false }); return }
    if (!isBffEnabled()) {
      setState({ data: fallback?.(query), loading: false, error: false })
      return
    }
    let cancelled = false
    setState((s) => ({ data: s.data, loading: true, error: false }))
    load(query)
      .then((data) => { if (!cancelled) setState({ data, loading: false, error: false }) })
      .catch(() => {
        if (cancelled) return
        if (fallbackOnError && fallback) setState({ data: fallback(query), loading: false, error: false })
        else setState({ data: undefined, loading: false, error: true })
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deps, enabled])

  return { ...state, retry: () => setAttempt((n) => n + 1) }
}

/** Palabras que van en minúscula dentro de un nombre («Herramientas y Maquinarias»). */
const SMALL = new Set(['y', 'e', 'o', 'u', 'de', 'del', 'la', 'las', 'el', 'los', 'para', 'con', 'en', 'a', 'al', 'por', 'sin'])

/** «bosch» → «Bosch», «black+decker» → «Black+Decker», «no definido» → «No Definido». */
export function niceLabel(s: string): string {
  return s
    .toLowerCase()
    .split(' ')
    .map((w, i) => (i > 0 && SMALL.has(w) ? w : w.replace(/(^|[+\-/])(\p{L})/gu, (_m, p: string, c: string) => p + c.toUpperCase())))
    .join(' ')
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/**
 * Listado local (sin BFF): filtra por marca, ordena por precio y pagina sobre
 * los productos de ejemplo, con la faceta de marca calculada sobre ellos.
 */
export function localListing(all: Product[], q: ListingQuery): ListingResult {
  const counts = new Map<string, number>()
  for (const p of all) counts.set(norm(p.brand), (counts.get(norm(p.brand)) ?? 0) + 1)
  let list = q.brand ? all.filter((p) => norm(p.brand) === norm(q.brand!)) : all
  const price = (p: Product) => p.retailOffer ?? p.retailPrice
  if (q.sort === 'price_asc') list = [...list].sort((a, b) => price(a) - price(b))
  if (q.sort === 'price_desc') list = [...list].sort((a, b) => price(b) - price(a))
  const page = q.page ?? 1
  return {
    total: list.length,
    page,
    pageSize: LISTING_PAGE_SIZE,
    products: list.slice((page - 1) * LISTING_PAGE_SIZE, page * LISTING_PAGE_SIZE),
    filters: [{
      code: 'brand',
      label: 'Marca',
      options: [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, label: value, count })),
    }],
    sortOptions: DEFAULT_SORTS.filter((o) => WORKING_SORTS.has(o.value)),
  }
}

/** Normaliza nombres para comparar (sin tildes ni mayúsculas). */
export { norm as normalizeName }
