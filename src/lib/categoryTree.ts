import type { BffCategoryNode } from '@/api/types'
import { categories as localCategories } from '@/data/products'
import { categoryTree as localTree } from '@/data/menu'
import { subcatIconName, type IconName } from '@/components/Icon'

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
