import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { useCmsEditor } from '@/cms/editor/context'

/** Desplazamiento mínimo del dedo (px) para cambiar de diapositiva. */
const SWIPE_PX = 40

/**
 * Comportamiento común de los carruseles (portada y «Banner con imagen»):
 * avanza solo cada 5,5 s y se detiene con el cursor o el foco encima, con
 * «reducir movimiento», con el botón de pausa (si el carrusel lo muestra) y en
 * el editor del CMS. En el teléfono se cambia deslizando.
 */
export function useCarousel(n: number) {
  const [current, setIndex] = useState(0)
  const [held, setHeld] = useState(false)
  const [stopped, setStopped] = useState(false)
  const { active: editing } = useCmsEditor()
  const startRef = useRef<{ x: number; y: number } | null>(null)
  // En el editor se pueden quitar diapositivas: el índice no queda fuera.
  const index = n > 0 ? Math.min(current, n - 1) : 0

  useEffect(() => {
    if (n <= 1 || held || stopped || editing) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) return
    const t = setInterval(() => setIndex((v) => (v + 1) % n), 5500)
    return () => clearInterval(t)
  }, [n, held, stopped, editing])

  const go = (d: number) => setIndex((index + d + n) % n)

  return {
    index,
    go,
    setIndex,
    stopped,
    toggleStopped: () => setStopped((v) => !v),
    /** Para el elemento raíz del carrusel. */
    rootProps: {
      onMouseEnter: () => setHeld(true),
      onMouseLeave: () => setHeld(false),
      onFocusCapture: () => setHeld(true),
      onBlurCapture: () => setHeld(false),
      onTouchStart: (e: TouchEvent) => {
        startRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
      },
      onTouchEnd: (e: TouchEvent) => {
        const start = startRef.current
        startRef.current = null
        if (!start || n <= 1) return
        const dx = e.changedTouches[0].clientX - start.x
        const dy = e.changedTouches[0].clientY - start.y
        if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1)
      },
    },
  }
}

/**
 * Atributos de una diapositiva: las que no se ven quedan fuera del teclado y
 * del lector de pantalla (`inert` va como texto: React 18 no conoce la
 * propiedad booleana).
 */
export function slideProps(idx: number, index: number): Record<string, unknown> {
  return idx === index ? {} : { inert: '', 'aria-hidden': true }
}
