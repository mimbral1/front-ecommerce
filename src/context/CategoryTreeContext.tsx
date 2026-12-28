'use client'

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { BffCategoryNode, BffMenuItem } from '@/api/types'
import { isBffEnabled } from '@/api/web-bff.client'
import { fetchNavigation } from '@/api/navigation.api'
import { fromBffTree, localNavTree, type NavCategory } from '@/lib/categoryTree'

interface CategoryTreeState {
  /** Categorías principales con sus hijas (3 niveles). */
  roots: NavCategory[]
  /** true si vienen del catálogo (BFF); false si es la lista local de respaldo. */
  live: boolean
  /** Menú de navegación del CMS (`main`), tal como llegó. Sólo lo usa el
   *  encabezado (`useBffNavigation`); lo demás va con el árbol completo. */
  menu: BffMenuItem[] | null
}

const CategoryTreeContext = createContext<CategoryTreeState | undefined>(undefined)

/**
 * Árbol de categorías para menú, barra de categorías, portada y páginas, y el
 * menú de navegación que marketing arma en el CMS.
 *
 * - En Next, el layout del storefront lo lee del BFF en el servidor y lo pasa
 *   como `initial`: el HTML ya sale con las categorías del catálogo (sin
 *   parpadeo y con los enlaces visibles para buscadores).
 * - Sin `initial` (SPA de Vite, o el servidor no pudo leerlo), se pide al BFF
 *   desde el navegador; mientras tanto y ante fallo, la lista local.
 */
export function CategoryTreeProvider({ initial, initialMenu, children }: {
  initial?: BffCategoryNode[] | null
  initialMenu?: BffMenuItem[] | null
  children: ReactNode
}) {
  const [tree, setTree] = useState<BffCategoryNode[] | null>(initial && initial.length ? initial : null)
  const [menu, setMenu] = useState<BffMenuItem[] | null>(initialMenu ?? null)

  useEffect(() => {
    if (tree || !isBffEnabled()) return
    let cancelled = false
    fetchNavigation()
      .then((nav) => {
        if (cancelled || !nav.categoryTree?.length) return
        setTree(nav.categoryTree)
        setMenu(nav.menu?.items ?? null)
      })
      .catch(() => {
        /* BFF caído: queda la lista local */
      })
    return () => {
      cancelled = true
    }
  }, [tree])

  const value = useMemo<CategoryTreeState>(
    () => (tree ? { roots: fromBffTree(tree), live: true, menu } : { roots: localNavTree(), live: false, menu: null }),
    [tree, menu],
  )
  return <CategoryTreeContext.Provider value={value}>{children}</CategoryTreeContext.Provider>
}

export function useCategoryTree(): CategoryTreeState {
  const ctx = useContext(CategoryTreeContext)
  if (ctx) return ctx
  // Fuera del provider (tests, vistas sueltas): lista local.
  return { roots: localNavTree(), live: false, menu: null }
}
