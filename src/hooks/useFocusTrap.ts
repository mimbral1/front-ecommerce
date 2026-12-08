import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Atrapa el foco dentro de `containerRef` mientras el componente está montado
 * (paneles modales: BottomSheet, asistente de compra):
 *  - al montar mueve el foco a `initialFocus` (o al primer elemento enfocable);
 *  - Tab / Shift+Tab ciclan dentro del contenedor;
 *  - Escape llama a `onEscape`;
 *  - al desmontar devuelve el foco a donde estaba (p. ej. el botón que abrió).
 * `onEscape` se lee de una ref: pasar una función inline no re-ejecuta el
 * efecto (antes cada render volvía a mover el foco al primer botón).
 */
export function useFocusTrap(
  containerRef: RefObject<HTMLElement>,
  onEscape: () => void,
  initialFocus?: RefObject<HTMLElement>,
): void {
  const escRef = useRef(onEscape)
  escRef.current = onEscape

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null
    const container = containerRef.current
    const focusables = () =>
      Array.from(container?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter((el) => el.offsetParent !== null || el === document.activeElement)
    ;(initialFocus?.current ?? focusables()[0] ?? container)?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        escRef.current()
        return
      }
      if (e.key !== 'Tab' || !container) return
      const items = focusables()
      if (!items.length) {
        e.preventDefault()
        container.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement as HTMLElement | null
      const inside = !!active && container.contains(active)
      if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      prevFocus?.focus?.()
    }
    // Solo al montar/desmontar: los refs son estables.
  }, [])
}
