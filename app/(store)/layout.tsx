import StoreShell from '../StoreShell'
import { fetchNavigation } from '@/api/navigation.api'
import type { BffCategoryNode } from '@/api/types'
import { CategoryTreeProvider } from '@/context/CategoryTreeContext'

/**
 * El árbol de categorías del catálogo se lee en el servidor (BFF, que lo tiene
 * cacheado en Redis) para que el header, la barra de categorías y la portada
 * salgan ya con las categorías reales en el HTML. Se revalida cada 10 minutos.
 */
export const revalidate = 600

async function getCategoryTree(): Promise<BffCategoryNode[] | null> {
  try {
    const nav = await fetchNavigation()
    return nav.categoryTree?.length ? nav.categoryTree : null
  } catch {
    return null
  }
}

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const tree = await getCategoryTree()
  return (
    <CategoryTreeProvider initial={tree}>
      <StoreShell>{children}</StoreShell>
    </CategoryTreeProvider>
  )
}
