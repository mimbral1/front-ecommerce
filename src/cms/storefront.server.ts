/**
 * Páginas de la tienda desde el CMS (sólo servidor).
 *
 * Regla de negocio (Jonathan Molina, 10-12-2026): la tienda NUNCA se queda sin
 * página. Orden de lectura:
 *   1. BFF `GET /content/storefront?path=` (el BFF a su vez entrega su última
 *      versión buena si el CMS no responde). Las rutas que usan esto declaran
 *      `revalidate = 1800`: se refresca desde el CMS cada 30 minutos.
 *   2. Si el BFF no responde: la última versión que esta tienda recibió bien
 *      (guardada en disco, sobrevive a reinicios).
 *   3. Si nunca recibió una: la copia incluida en la tienda (`./paginas`), que
 *      es el mismo contenido con que se cargó el CMS.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { webBffRequest, isBffEnabled } from '@/api/web-bff.client'
import type { StorefrontPage } from './blocks'
import { BUNDLED_PAGES, SITE_PATH } from './paginas'

/** Cada cuánto se refresca una página desde el CMS (segundos). */
export const STOREFRONT_REVALIDATE_SECONDS = 1800

const LAST_GOOD_DIR = path.join(process.cwd(), '.next', 'cache', 'cms-paginas')

function lastGoodFile(slug: string): string {
  const name = createHash('sha1').update(slug).digest('hex').slice(0, 16)
  return path.join(LAST_GOOD_DIR, `${name}.json`)
}

function isPage(value: unknown): value is StorefrontPage {
  return (
    !!value &&
    typeof value === 'object' &&
    Array.isArray((value as StorefrontPage).sections)
  )
}

async function saveLastGood(slug: string, page: StorefrontPage): Promise<void> {
  try {
    await fs.mkdir(LAST_GOOD_DIR, { recursive: true })
    await fs.writeFile(lastGoodFile(slug), JSON.stringify(page), 'utf8')
  } catch {
    /* sin disco escribible: queda la copia incluida */
  }
}

async function readLastGood(slug: string): Promise<StorefrontPage | null> {
  try {
    const parsed = JSON.parse(await fs.readFile(lastGoodFile(slug), 'utf8'))
    return isPage(parsed) ? parsed : null
  } catch {
    return null
  }
}

/** Normaliza la ruta de la tienda al slug del CMS ("/", "/servicios", "/legal/terminos"). */
export function toCmsSlug(route: string): string {
  const clean = route.split(/[?#]/)[0].trim()
  if (!clean || clean === '/') return '/'
  return `/${clean.replace(/^\/+|\/+$/g, '')}`
}

/** Página de la tienda. Nunca lanza: si todo falla, entrega la copia incluida. */
export async function getStorefrontPage(route: string): Promise<StorefrontPage> {
  const slug = toCmsSlug(route)
  if (isBffEnabled()) {
    try {
      const page = await webBffRequest<unknown>('/content/storefront', { query: { path: slug } })
      if (isPage(page)) {
        await saveLastGood(slug, page)
        return page
      }
    } catch {
      /* sigue con la última versión guardada */
    }
    const lastGood = await readLastGood(slug)
    if (lastGood) return lastGood
  }
  const bundled = BUNDLED_PAGES[slug]
  if (bundled) return bundled
  return { slug, title: '', sections: [] }
}

/** Configuración del sitio (encabezado y pie): página `/_sitio` del CMS. */
export function getSiteSettings(): Promise<StorefrontPage> {
  return getStorefrontPage(SITE_PATH)
}
