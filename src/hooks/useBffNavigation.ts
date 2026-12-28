import { useMemo } from 'react'
import { useCmsEditor } from '@/cms/editor/context'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import { applyMenu, type NavCategory } from '@/lib/categoryTree'

/**
 * Categorías que muestra el encabezado (mega-menú, barra de categorías y menú
 * del teléfono): el menú `main` del CMS aplicado sobre el árbol del catálogo;
 * en el editor, el borrador que mandó el OMS. Sin menú, ante fallo o si el menú
 * no tiene ninguna categoría reconocible, el árbol del catálogo tal cual.
 *
 * Sólo para el encabezado: migas, `categoria:<icono>`, buscador y páginas de
 * categoría usan `useCategoryTree().roots`, que tiene siempre todo el árbol.
 */
export function useBffNavigation(): NavCategory[] {
  const { roots, menu: published } = useCategoryTree()
  const { menu: draft } = useCmsEditor()
  const items = draft?.items ?? published
  return useMemo(() => (items?.length ? applyMenu(roots, items) : null) ?? roots, [roots, items])
}
