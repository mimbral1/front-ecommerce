import { useEffect, useState } from 'react'
import type { Product } from '@/types'
import type { Slide } from '@/components/HeroCarousel'
import { isBffEnabled } from '@/api/web-bff.client'
import { fetchHome } from '@/api/home.api'
import { cardToProduct } from '@/api/adapters'
import { registerProducts } from '@/api/registry'
import type { BffBanner, BffHome, BffHomeSection } from '@/api/types'
import { products as mockProducts } from '@/data/products'

/**
 * Home completa desde el BFF: contenido CMS (hero, secciones, banners) +
 * productos ya enriquecidos (precio/stock/promos). Una sola llamada a
 * `GET /home`; con esto la página que arma marketing en el CMS llega tal cual
 * al cliente (CMS → cms-service → BFF → aquí). Degradación elegante: sin BFF
 * (o ante fallo) `home` queda null y la página usa su maqueta local.
 */

export interface HomeResult {
  /** Página cruda del BFF (null en modo maqueta o ante fallo). */
  home: BffHome | null
  /** Productos de las vitrinas del CMS, adaptados al tipo del front. */
  products: Product[]
  /** true si los datos vienen del BFF. */
  live: boolean
  loading: boolean
}

/**
 * @param initial Página ya obtenida en el servidor (F3): siembra el estado y
 * evita el fetch client-side — el body server-rendered y el hidratado coinciden.
 */
export function useBffHome(initial?: BffHome | null): HomeResult {
  const seeded = initial
    ? {
        home: initial,
        products: catalogProducts(initial),
        live: true,
        loading: false,
      }
    : null
  const [state, setState] = useState<HomeResult>(
    seeded ?? {
      home: null,
      products: mockProducts,
      live: false,
      loading: isBffEnabled(),
    },
  )

  useEffect(() => {
    if (seeded || !isBffEnabled()) return
    let cancelled = false
    fetchHome()
      .then((home) => {
        if (cancelled) return
        setState({
          home,
          products: catalogProducts(home),
          live: true,
          loading: false,
        })
      })
      .catch(() => {
        if (!cancelled) setState({ home: null, products: mockProducts, live: false, loading: false })
      })
    return () => {
      cancelled = true
    }
  }, [])

  return state
}

/* ------------------- Adaptadores contenido CMS → UI ---------------------- */

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v : undefined
}

/** Solo rutas internas sirven para <Link>; URLs externas caen al fallback. */
function internalPath(url: string | null | undefined, fallback: string): string {
  return url && url.startsWith('/') ? url : fallback
}

const HERO_FALLBACK_BG = 'linear-gradient(120deg,#16253f,#284270)'

/**
 * Imagen de Cloudinary en el formato y calidad que mejor acepte el navegador
 * (`f_auto,q_auto`): un banner de 2000 px baja de ~400 KB a ~150 KB. Una URL
 * que no es de Cloudinary se usa tal cual.
 */
export function optimizedImage(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  const mark = '/image/upload/'
  const i = url.indexOf(mark)
  if (!url.startsWith('https://res.cloudinary.com/') || i < 0) return url
  const cut = i + mark.length
  return `${url.slice(0, cut)}f_auto,q_auto/${url.slice(cut)}`
}

/**
 * Banner del CMS → slide del carrusel de la home. Los banners de marketing son
 * imágenes completas (texto, precios y botón vienen dentro de la imagen): el
 * slide entero es el enlace. Sin imagen, cae al slide de texto.
 */
function bannerToSlide(b: BffBanner): Slide {
  const imageUrl = optimizedImage(b.desktopImageUrl ?? b.mobileImageUrl)
  return {
    id: b.id,
    bg: HERO_FALLBACK_BG,
    eyebrow: b.name,
    title: b.altText ?? b.name,
    ctaLabel: 'Ver más',
    ctaTo: internalPath(b.targetUrl, '/ofertas'),
    imageUrl,
    imageAlt: b.altText ?? b.name,
    fullImage: Boolean(imageUrl),
  }
}

/** Bloque hero de la página CMS (data libre) → slide, si trae lo mínimo. */
function heroDataToSlide(data: Record<string, unknown>): Slide | null {
  const title = str(data.title) ?? str(data.headline)
  if (!title) return null
  return {
    id: 'cms-hero',
    bg: str(data.background) ?? str(data.backgroundColor) ?? HERO_FALLBACK_BG,
    eyebrow: str(data.eyebrow) ?? str(data.subtitle) ?? '',
    title,
    ctaLabel: str(data.ctaLabel) ?? 'Ver más',
    ctaTo: internalPath(str(data.ctaUrl) ?? str(data.link), '/ofertas'),
    imageUrl: str(data.image) ?? str(data.imageDesktop),
    imageAlt: str(data.alt) ?? title,
  }
}

/**
 * Slides del carrusel a partir del contenido CMS publicado. Prioriza los
 * banners con placement de hero; suma el bloque hero de la página si existe.
 * Devuelve [] si el CMS no publicó nada usable (Personas queda sin hero; B2B usa sus slides).
 */
export function cmsSlides(home: BffHome | null): Slide[] {
  if (!home) return []
  const slides: Slide[] = []
  const hero = home.hero && typeof home.hero === 'object' ? heroDataToSlide(home.hero) : null
  if (hero) slides.push(hero)
  const banners = [...home.banners]
    .filter((b) => (b.status ?? '').toUpperCase() !== 'INACTIVE')
    .filter((b) => !b.placement || /hero/i.test(b.placement))
    // Mayor prioridad primero, igual que el orden en que los entrega el CMS.
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
  slides.push(...banners.map(bannerToSlide))
  return slides
}

/**
 * ¿La sección dibuja sus propios productos (vitrina manual o de colección,
 * producto destacado)? El BFF también les completa `products`.
 */
function hasOwnProducts(s: BffHomeSection): boolean {
  if (s.type === 'product-highlight') return true
  return s.type === 'product-shelf' && (s.data?.source === 'manual' || s.data?.source === 'collection')
}

/**
 * Vitrinas armadas en el CMS (las que dibuja `product-shelf` con `source: cms`).
 * No incluye las secciones que ya muestran sus propios productos: se repetirían
 * y, además, apagarían las filas de respaldo (`fallbackForCms`).
 */
export function cmsProductSections(home: BffHome | null): BffHomeSection[] {
  if (!home) return []
  return home.sections.filter((s) => (s.products?.length ?? 0) > 0 && !hasOwnProducts(s))
}

/**
 * Productos con que se arman las filas de ofertas, destacados y más vendidos:
 * los de las vitrinas del CMS; si no hay, los demás de la portada (productos
 * reales antes que los de ejemplo). Deja registrados todos los que llegaron,
 * para que el carro y las fichas los encuentren.
 */
function catalogProducts(home: BffHome): Product[] {
  const toProducts = (sections: BffHomeSection[]) => sections.flatMap((s) => s.products ?? []).map((c) => cardToProduct(c))
  const all = toProducts(home.sections)
  registerProducts(all)
  const fromCms = toProducts(cmsProductSections(home))
  if (fromCms.length) return fromCms
  return all.length ? all : mockProducts
}

/**
 * Banners de imagen para la franja intermedia: solo placements que NO son de
 * hero (esos ya van al carrusel). Hoy el BFF entrega el placement `home-hero`,
 * así que esta franja se activa cuando publique otros placements.
 */
export function cmsStripBanners(home: BffHome | null): BffBanner[] {
  if (!home) return []
  return home.banners.filter(
    (b) => !/hero/i.test(b.placement ?? '') && !!(b.desktopImageUrl ?? b.mobileImageUrl),
  )
}
