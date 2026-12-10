import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { Link } from '@/nav'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import type { IconName } from '@/components/Icon'
import type { ActionLink } from '../blocks'
import { isExternalHref, resolveHref } from './href'

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { href: string; children?: ReactNode }

/**
 * Enlace de un bloque del CMS: resuelve `categoria:<icono>` con el árbol real
 * de categorías; lo interno va por el router (`Link` de '@/nav') y lo externo
 * (https:, mailto:, tel:) con un `<a>` común.
 */
export function CmsLink({ href, children, ...rest }: Props) {
  const { roots } = useCategoryTree()
  const to = resolveHref(href, roots)
  if (isExternalHref(to)) return <a href={to} {...rest}>{children}</a>
  return <Link to={to} {...rest}>{children}</Link>
}

/** Clases del botón de una acción: `btn btn--primary` / `btn btn--ghost` (+ tamaño). */
export function actionClassName(style: ActionLink['style'], size?: 'lg' | 'block'): string {
  const kind = style === 'ghost' ? 'btn btn--ghost' : style === 'link' ? '' : 'btn btn--primary'
  return [kind, size ? `btn--${size}` : ''].filter(Boolean).join(' ')
}

/** Los íconos del CMS son nombres de `IconName` (texto libre en el contrato). */
export function iconName(name: string | undefined): IconName {
  return (name ?? '') as IconName
}
