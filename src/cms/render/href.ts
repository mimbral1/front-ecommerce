import type { NavCategory } from '@/lib/categoryTree'
import { rootHrefByIcon } from '@/lib/categoryTree'
import type { IconName } from '@/components/Icon'

/** `categoria:<icono>` → enlace a la categoría raíz real; el resto queda igual. */
export function resolveHref(href: string, roots: NavCategory[]): string {
  if (href.startsWith('categoria:')) {
    return rootHrefByIcon(roots, href.slice('categoria:'.length) as IconName)
  }
  return href
}

/** Enlaces que salen del sitio (se abren con <a>, no con el router). */
export function isExternalHref(href: string): boolean {
  return /^(https?:|mailto:|tel:)/i.test(href)
}
