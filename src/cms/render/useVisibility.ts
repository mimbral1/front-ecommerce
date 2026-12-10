import type { Visibility, Visible } from '../blocks'
import { useAudience } from '../editor/context'
import { isVisibleFor, visibleItems } from './visibility'

/**
 * Visibilidad por modo (Personas/Empresas) y sesión, para bloques e ítems. En
 * modo editor se evalúa con la audiencia elegida en el OMS.
 */
export function useVisibility() {
  const { mode, hasSession } = useAudience()
  return {
    visible: (v: Visibility | undefined): boolean => isVisibleFor(v, mode, hasSession),
    items: <T extends Visible>(list: T[] | undefined): T[] => visibleItems(list, mode, hasSession),
  }
}
