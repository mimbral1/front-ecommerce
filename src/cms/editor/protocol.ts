/**
 * Protocolo del editor visual (front OMS ⇄ tienda en iframe), v1.
 *
 * Es el mismo documento con que se programa el lado del front OMS: si se
 * cambia un mensaje aquí, hay que cambiarlo allá.
 *
 *  - Todos los mensajes van con `window.postMessage(obj, origenDestino)` y
 *    llevan `obj.source` y `obj.type`. Nunca se usa `'*'` como destino.
 *  - Tienda → OMS (`source: 'mimbral-tienda'`): `ready`, `select`, `action`.
 *  - OMS → tienda (`source: 'mimbral-oms-cms'`): `draft`, `select`,
 *    `audience`, `menu`.
 */
import type { BffMenuItem } from '@/api/types'
import {
  BLOCK_TYPES,
  type BlockMode,
  type BlockSession,
  type BlockType,
  type CmsSection,
  type StorefrontPage,
  type Zone,
} from '../blocks'

export const STORE_SOURCE = 'mimbral-tienda'
export const OMS_SOURCE = 'mimbral-oms-cms'

/** Parámetro de la URL que pide el modo editor (`?cms-editor=1`). */
export const EDITOR_QUERY_PARAM = 'cms-editor'

/** Atributo con que se marca la raíz de cada bloque en modo editor. */
export const SECTION_ATTR = 'data-cms-section'

/** Marca de los controles que en modo editor siguen funcionando: sus clics no
 *  se bloquean ni seleccionan (barra de acciones, flechas de un carrusel). */
export const EDITOR_UI_ATTR = 'data-cmsed-ui'

/**
 * Lo que esta tienda sabe dibujar: los tipos de bloque, las fuentes nuevas de
 * `product-shelf` y el menú de navegación (mensaje `menu`). Va en `ready` para que el OMS avise cuando la tienda
 * publicada todavía no muestra un bloque; un OMS anterior ignora el campo.
 */
export const STORE_FEATURES: readonly string[] = [
  ...BLOCK_TYPES,
  'product-shelf:manual',
  'product-shelf:collection',
  'menu',
]

export type EditorAction = 'up' | 'down' | 'duplicate' | 'toggle' | 'remove' | 'add-after'

export interface EditorAudience {
  mode: BlockMode
  session: BlockSession
}

// ------------------------------------------------------------ tienda → OMS

export type StoreMessage =
  | { source: typeof STORE_SOURCE; type: 'ready'; path: string; slug: string | null; features?: readonly string[] }
  | { source: typeof STORE_SOURCE; type: 'select'; sectionId: string }
  | { source: typeof STORE_SOURCE; type: 'action'; action: EditorAction; sectionId: string }

// ------------------------------------------------------------ OMS → tienda

/** Vista previa del menú de navegación. */
export interface EditorMenu {
  /** Borrador del menú `main`, en el orden en que se muestra (null = lo publicado). */
  items: BffMenuItem[] | null
  /** Abrir el mega-menú (escritorio) o el menú del teléfono. */
  open: boolean
}

export type OmsMessage =
  | { type: 'draft'; page: StorefrontPage }
  | { type: 'select'; sectionId: string | null }
  | { type: 'audience'; audience: EditorAudience }
  | { type: 'menu'; menu: EditorMenu }

/**
 * Orígenes del front OMS que pueden abrir la tienda en modo editor
 * (`NEXT_PUBLIC_CMS_EDITOR_ORIGINS`, separados por coma o espacio). Vacía ⇒
 * modo editor desactivado. Acceso literal: Next lo reemplaza al construir.
 */
export function editorOrigins(): string[] {
  const raw = typeof process !== 'undefined' && process.env ? process.env.NEXT_PUBLIC_CMS_EDITOR_ORIGINS : undefined
  return parseOrigins(raw)
}

export function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(/[\s,]+/)
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean)
}

/** Slug normalizado ("/", "/servicios", "/legal/terminos", "/_sitio"). */
export function normalizeSlug(slug: string): string {
  const clean = slug.split(/[?#]/)[0].trim()
  if (!clean || clean === '/') return '/'
  return `/${clean.replace(/^\/+|\/+$/g, '')}`
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

const ZONES: readonly Zone[] = ['HEADER', 'MAIN', 'SIDEBAR', 'FOOTER']

/**
 * Página del borrador → página de la tienda. Las secciones con
 * `isVisible === false` no se dibujan; una sección sin `type` se descarta.
 */
function draftPage(value: unknown): StorefrontPage | null {
  if (!isObject(value) || typeof value.slug !== 'string' || !Array.isArray(value.sections)) return null
  const sections: CmsSection[] = []
  for (const raw of value.sections) {
    if (!isObject(raw) || typeof raw.type !== 'string') continue
    if (raw.isVisible === false) continue
    sections.push({
      id: typeof raw.id === 'string' || typeof raw.id === 'number' ? String(raw.id) : undefined,
      type: raw.type as BlockType,
      zone: ZONES.includes(raw.zone as Zone) ? (raw.zone as Zone) : undefined,
      position: typeof raw.position === 'number' ? raw.position : undefined,
      data: (isObject(raw.data) ? raw.data : {}) as CmsSection['data'],
    })
  }
  return {
    slug: normalizeSlug(value.slug),
    title: typeof value.title === 'string' ? value.title : '',
    sections,
  }
}

const text = (v: unknown): string | null => (typeof v === 'string' || typeof v === 'number' ? String(v) : null)

/** Ítems del menú del borrador (hasta `depth` niveles; lo que no es un ítem se descarta). */
function menuItems(value: unknown, prefix = 'm', depth = 4): BffMenuItem[] {
  if (!Array.isArray(value) || depth === 0) return []
  return value.filter(isObject).map((raw, i) => {
    const id = text(raw.id) ?? `${prefix}-${i}`
    return {
      id,
      label: text(raw.label) ?? '',
      url: text(raw.url),
      categoryId: text(raw.categoryId),
      icon: text(raw.icon),
      isVisible: raw.isVisible !== false,
      children: menuItems(raw.children, id, depth - 1),
    }
  })
}

/** Mensaje del OMS ya validado (o null si no es del protocolo). */
export function parseOmsMessage(data: unknown): OmsMessage | null {
  if (!isObject(data) || data.source !== OMS_SOURCE) return null
  switch (data.type) {
    case 'draft': {
      const page = draftPage(data.page)
      return page ? { type: 'draft', page } : null
    }
    case 'select':
      if (data.sectionId === null) return { type: 'select', sectionId: null }
      if (typeof data.sectionId === 'string' || typeof data.sectionId === 'number') {
        return { type: 'select', sectionId: String(data.sectionId) }
      }
      return null
    case 'audience':
      if ((data.mode === 'b2c' || data.mode === 'b2b') && (data.session === 'guest' || data.session === 'customer')) {
        return { type: 'audience', audience: { mode: data.mode, session: data.session } }
      }
      return null
    case 'menu':
      return {
        type: 'menu',
        menu: { items: Array.isArray(data.items) ? menuItems(data.items) : null, open: data.open === true },
      }
    default:
      return null
  }
}
