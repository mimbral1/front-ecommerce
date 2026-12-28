import type { BffCategoryNode, BffMenuItem } from '@/api/types'
import { categories as localCategories } from '@/data/products'
import { categoryTree as localTree } from '@/data/menu'
import { isIconName, subcatIconName, type IconName } from '@/components/Icon'

/**
 * Categoría del menú, ya lista para pintar: nombre, enlace e ícono.
 *
 * Fuente: árbol de categorías ACTIVAS del catálogo, vía web-bff
 * (`GET /navigation` → `categoryTree`). Si el BFF no está configurado o no
 * responde, se usa la lista local de la maqueta (`localNavTree`).
 */
export interface NavCategory {
  id: string
  name: string
  slug: string
  href: string
  icon: IconName
  children: NavCategory[]
  /** Ítem del menú que no es una categoría: un enlace propio (o, sin `href`, un
   *  título que sólo agrupa). */
  custom?: boolean
}

/**
 * Ícono de cada categoría principal del catálogo (por slug). Las que no estén
 * aquí toman uno por palabras clave del nombre (`subcatIconName`).
 */
const ROOT_ICONS: Record<string, IconName> = {
  'aire-libre-y-mascotas': 'aire-libre',
  automovil: 'automovil',
  bano: 'bano',
  'cocina-y-menaje': 'cocina',
  'decoracion-e-iluminacion': 'decoracion',
  dormitorio: 'dormitorio',
  'electrohogar-y-climatizacion': 'electrohogar',
  'ferreteria-y-seguridad': 'ferreteria',
  'gasfiteria-y-electricidad': 'gasfiteria',
  'herramientas-y-maquinarias': 'herramientas',
  'jardin-y-terraza': 'jardin',
  'libreria-y-cumpleanos': 'star',
  'materiales-de-construccion': 'construccion',
  muebles: 'muebles',
  'organizacion-y-limpieza': 'sparkle',
  'pintura-y-terminaciones': 'pinturas',
  'pisos-y-alfombras': 'pisos',
  'puertas-y-ventanas': 'home',
}

/** Árbol del BFF → árbol del menú. */
export function fromBffTree(tree: BffCategoryNode[]): NavCategory[] {
  const map = (n: BffCategoryNode, depth: number): NavCategory => ({
    id: n.id,
    name: n.name,
    slug: n.slug,
    href: `/categoria/${n.slug}`,
    icon: depth === 0 ? ROOT_ICONS[n.slug] ?? subcatIconName(n.name) : subcatIconName(n.name),
    children: (n.children ?? []).map((c) => map(c, depth + 1)),
  })
  return tree.map((n) => map(n, 0))
}

/** `/categoria/<slug>` (también con dominio) → slug; otra dirección → null. */
function categorySlug(url: string): string | null {
  const m = url.match(/^(?:https?:\/\/[^/]+)?\/categoria\/([^/?#]+)\/?$/i)
  if (!m) return null
  try {
    return decodeURIComponent(m[1]).toLowerCase()
  } catch {
    return null
  }
}

/** Direcciones que se pueden poner en el menú (nada de `javascript:` y similares). */
const isMenuUrl = (url: string) => /^(\/|#|https?:|mailto:|tel:)/i.test(url)

/**
 * Menú de navegación del CMS (menú `main`) sobre el árbol del catálogo.
 *
 * Mandan el orden y los nombres del menú, y lo que no está en él (o está
 * oculto) no se muestra. Cada ítem se reconoce por `categoryId` o por su `url`
 * `/categoria/<slug>`; sin hijos, conserva las subcategorías del catálogo. Una
 * categoría que ya no está activa se omite, y un ítem con otra dirección es un
 * enlace. Devuelve null si no reconoce ninguna categoría: se usa el catálogo.
 */
export function applyMenu(roots: NavCategory[], items: BffMenuItem[]): NavCategory[] | null {
  const byId = new Map<string, NavCategory>()
  const bySlug = new Map<string, NavCategory>()
  for (const c of flattenNavCategories(roots)) {
    byId.set(c.id, c)
    if (!bySlug.has(c.slug)) bySlug.set(c.slug, c)
  }
  let recognized = 0

  const mapAll = (list: BffMenuItem[]): NavCategory[] =>
    list.filter((i) => i.isVisible !== false).map(mapItem).filter((n): n is NavCategory => n !== null)

  const mapItem = (item: BffMenuItem): NavCategory | null => {
    const url = item.url?.trim() ?? ''
    const slug = categorySlug(url)
    const category = (item.categoryId ? byId.get(item.categoryId) : undefined) ?? (slug ? bySlug.get(slug) : undefined)
    const own = item.children ?? []
    const icon = isIconName(item.icon) ? item.icon : undefined
    const name = item.label?.trim()
    if (category) {
      recognized++
      return {
        ...category,
        id: item.id,
        name: name || category.name,
        icon: icon ?? category.icon,
        children: own.length ? mapAll(own) : category.children,
      }
    }
    if (slug || (item.categoryId && !url) || !name) return null
    const children = mapAll(own)
    const href = isMenuUrl(url) ? url : ''
    if (!href && !children.length) return null
    return { id: item.id, name, slug: '', href, icon: icon ?? subcatIconName(name), children, custom: true }
  }

  const menu = mapAll(items)
  return recognized > 0 ? menu : null
}

/**
 * Respaldo sin BFF: la lista local de la maqueta con el mismo formato. El
 * tercer nivel de la maqueta no tiene página de categoría: enlaza a búsqueda.
 */
export function localNavTree(): NavCategory[] {
  return localCategories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    href: `/categoria/${c.slug}`,
    icon: (c.icon as IconName) ?? subcatIconName(c.name),
    children: (localTree[c.id] ?? []).map((sub, i) => ({
      id: `${c.id}-${i}`,
      name: sub.name,
      slug: c.slug,
      href: `/categoria/${c.slug}`,
      icon: subcatIconName(sub.name),
      children: sub.children.map((ch) => ({
        id: `${c.id}-${i}-${ch}`,
        name: ch,
        slug: c.slug,
        href: `/buscar?q=${encodeURIComponent(ch)}`,
        icon: subcatIconName(ch),
        children: [],
      })),
    })),
  }))
}

/**
 * Enlace a la categoría principal que corresponde a un ícono/tema (p. ej.
 * 'pinturas' → Pintura y Terminaciones). Para los enlaces fijos de la
 * portada: funcionan con el catálogo y con la lista local.
 */
export function rootHrefByIcon(roots: NavCategory[], icon: IconName): string {
  return roots.find((r) => r.icon === icon)?.href ?? `/categoria/${icon}`
}

/** Todas las categorías del árbol en una lista (raíces primero, luego sus hijas). */
export function flattenNavCategories(roots: NavCategory[]): NavCategory[] {
  const out: NavCategory[] = []
  const walk = (nodes: NavCategory[]) => nodes.forEach((n) => { out.push(n); walk(n.children) })
  walk(roots)
  return out
}

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Categorías cuyo nombre contiene el texto (sin distinguir tildes ni mayúsculas). */
export function matchNavCategories(roots: NavCategory[], text: string, limit: number): NavCategory[] {
  const t = plain(text.trim())
  if (!t) return []
  return flattenNavCategories(roots).filter((c) => plain(c.name).includes(t)).slice(0, limit)
}

/** Busca por slug en todo el árbol y devuelve el nodo con su ruta desde la raíz. */
export function findNavCategory(roots: NavCategory[], slug: string): { node: NavCategory; path: NavCategory[] } | null {
  const walk = (nodes: NavCategory[], path: NavCategory[]): { node: NavCategory; path: NavCategory[] } | null => {
    for (const n of nodes) {
      if (n.slug === slug) return { node: n, path: [...path, n] }
      const hit = walk(n.children, [...path, n])
      if (hit) return hit
    }
    return null
  }
  return walk(roots, [])
}
