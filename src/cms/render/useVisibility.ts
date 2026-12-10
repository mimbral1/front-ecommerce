import { useApp } from '@/context/AppContext'
import type { Visibility, Visible } from '../blocks'
import { isVisibleFor, visibleItems } from './visibility'

/** Visibilidad por modo (Personas/Empresas) y sesión, para bloques e ítems. */
export function useVisibility() {
  const { mode, customer } = useApp()
  const hasSession = Boolean(customer)
  return {
    visible: (v: Visibility | undefined): boolean => isVisibleFor(v, mode, hasSession),
    items: <T extends Visible>(list: T[] | undefined): T[] => visibleItems(list, mode, hasSession),
  }
}
