import type { Visibility, BlockMode } from '../blocks'

/** ¿Se muestra el bloque/ítem para este modo y sesión? Sin `visibility` = siempre. */
export function isVisibleFor(
  visibility: Visibility | undefined,
  mode: BlockMode,
  hasSession: boolean,
): boolean {
  if (!visibility) return true
  if (visibility.mode && visibility.mode !== mode) return false
  if (visibility.session === 'guest' && hasSession) return false
  if (visibility.session === 'customer' && !hasSession) return false
  return true
}

/** Filtra una lista de ítems con `visibility`. */
export function visibleItems<T extends { visibility?: Visibility }>(
  items: T[] | undefined,
  mode: BlockMode,
  hasSession: boolean,
): T[] {
  return (items ?? []).filter((i) => isVisibleFor(i.visibility, mode, hasSession))
}
