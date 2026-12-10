'use client'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { SECTION_ATTR, type EditorAction } from './protocol'

/** Pedido de llevar un bloque a la vista (un objeto nuevo por cada `select` del OMS). */
export type ScrollRequest = { sectionId: string }

interface Props {
  selectedId: string | null
  scrollRequest: ScrollRequest | null
  /** Cambia cuando cambia el borrador o la audiencia: hay que volver a medir. */
  layoutKey: unknown
  typeOf: (sectionId: string) => string | undefined
  onSelect: (sectionId: string) => void
  onAction: (action: EditorAction, sectionId: string) => void
}

type Box = { top: number; left: number; width: number; height: number }

/** Marca de la interfaz del editor: sus clics no se bloquean ni seleccionan. */
const UI_ATTR = 'data-cmsed-ui'

const ACTIONS: Array<{ action: EditorAction; label: string; title: string }> = [
  { action: 'up', label: '↑', title: 'Subir' },
  { action: 'down', label: '↓', title: 'Bajar' },
  { action: 'duplicate', label: 'Duplicar', title: 'Duplicar el bloque' },
  { action: 'toggle', label: 'Ocultar', title: 'Ocultar el bloque' },
  { action: 'remove', label: 'Quitar', title: 'Quitar el bloque' },
  { action: 'add-after', label: '+ Agregar debajo', title: 'Agregar un bloque debajo' },
]

function sectionElements(sectionId: string): HTMLElement[] {
  const selector = `[${SECTION_ATTR}="${CSS.escape(sectionId)}"]`
  return Array.from(document.querySelectorAll<HTMLElement>(selector))
}

/** Rectángulo (en la ventana) que cubre todas las raíces del bloque. */
function boxOf(sectionId: string | null): Box | null {
  if (!sectionId) return null
  let top = Infinity
  let left = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const el of sectionElements(sectionId)) {
    const r = el.getBoundingClientRect()
    if (!r.width && !r.height) continue
    top = Math.min(top, r.top)
    left = Math.min(left, r.left)
    right = Math.max(right, r.right)
    bottom = Math.max(bottom, r.bottom)
  }
  if (top === Infinity) return null
  return { top, left, width: right - left, height: bottom - top }
}

function sectionIdAt(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null
  return target.closest(`[${SECTION_ATTR}]`)?.getAttribute(SECTION_ATTR) ?? null
}

function isEditorUi(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest(`[${UI_ATTR}]`))
}

const boxStyle = (b: Box): CSSProperties => ({ top: b.top, left: b.left, width: b.width, height: b.height })

/** Barra sobre el borde superior derecho del bloque (adentro si no cabe arriba). */
function barStyle(b: Box): CSSProperties {
  const BAR_HEIGHT = 34
  const top = b.top - BAR_HEIGHT - 4 >= 4 ? b.top - BAR_HEIGHT - 4 : b.top + 4
  const right = Math.min(window.innerWidth - 4, b.left + b.width - 4)
  return { top, left: right }
}

/**
 * Sobrecapa del editor visual: contorno al pasar el cursor (con el tipo de
 * bloque), contorno marcado en el seleccionado y barra de acciones. Un clic
 * en la tienda sólo selecciona: los enlaces no navegan y los formularios no
 * se envían. Sólo se monta en modo editor.
 */
export default function CmsEditorOverlay({ selectedId, scrollRequest, layoutKey, typeOf, onSelect, onAction }: Props) {
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [boxes, setBoxes] = useState<{ hover: Box | null; selected: Box | null }>({ hover: null, selected: null })

  const idsRef = useRef({ hover: hoverId, selected: selectedId })
  idsRef.current = { hover: hoverId, selected: selectedId }
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const frameRef = useRef(0)

  /** Vuelve a medir en el próximo cuadro (agrupa scroll, cambios de tamaño, etc.). */
  const measure = useCallback(() => {
    cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => {
      const { hover, selected } = idsRef.current
      setBoxes({ hover: boxOf(hover), selected: boxOf(selected) })
    })
  }, [])

  // Al cambiar el bloque bajo el cursor, el seleccionado o el borrador.
  useEffect(() => { measure() }, [hoverId, selectedId, layoutKey, measure])

  // Al hacer scroll (también dentro de contenedores) y al cambiar el tamaño.
  useEffect(() => {
    window.addEventListener('scroll', measure, { capture: true, passive: true })
    window.addEventListener('resize', measure)
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(document.body)
    return () => {
      window.removeEventListener('scroll', measure, { capture: true })
      window.removeEventListener('resize', measure)
      observer?.disconnect()
      cancelAnimationFrame(frameRef.current)
    }
  }, [measure])

  // Bloque bajo el cursor.
  useEffect(() => {
    const onOver = (e: PointerEvent) => {
      if (isEditorUi(e.target)) return
      setHoverId(sectionIdAt(e.target))
    }
    const onLeave = (e: PointerEvent) => {
      if (!e.relatedTarget) setHoverId(null)
    }
    window.addEventListener('pointerover', onOver, { passive: true })
    document.addEventListener('pointerout', onLeave, { passive: true })
    return () => {
      window.removeEventListener('pointerover', onOver)
      document.removeEventListener('pointerout', onLeave)
    }
  }, [])

  // Un clic sólo selecciona: sin navegar, sin enviar formularios, sin los
  // manejadores de la tienda (se corta en la captura, antes que React).
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (isEditorUi(e.target)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.type !== 'click') return
      const sectionId = sectionIdAt(e.target)
      if (sectionId) onSelectRef.current(sectionId)
    }
    const onSubmit = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('click', onClick, true)
    window.addEventListener('auxclick', onClick, true)
    window.addEventListener('submit', onSubmit, true)
    return () => {
      window.removeEventListener('click', onClick, true)
      window.removeEventListener('auxclick', onClick, true)
      window.removeEventListener('submit', onSubmit, true)
    }
  }, [])

  // `select` del OMS: llevar el bloque a la vista (puede tardar un cuadro en
  // aparecer si llegó junto con un borrador nuevo).
  useEffect(() => {
    if (!scrollRequest) return
    let tries = 0
    let frame = 0
    const go = () => {
      const el = sectionElements(scrollRequest.sectionId)[0]
      if (el) el.scrollIntoView({ block: 'center' })
      else if (tries++ < 30) frame = requestAnimationFrame(go)
    }
    go()
    return () => cancelAnimationFrame(frame)
  }, [scrollRequest])

  const label = (sectionId: string) => typeOf(sectionId) ?? 'bloque'

  return (
    <div className="cmsed-layer" {...{ [UI_ATTR]: '' }}>
      {boxes.hover && hoverId && hoverId !== selectedId && (
        <div className="cmsed-box cmsed-box--hover" style={boxStyle(boxes.hover)} aria-hidden>
          <span className="cmsed-tag">{label(hoverId)}</span>
        </div>
      )}
      {boxes.selected && selectedId && (
        <>
          <div className="cmsed-box cmsed-box--selected" style={boxStyle(boxes.selected)} aria-hidden>
            <span className="cmsed-tag">{label(selectedId)}</span>
          </div>
          <div className="cmsed-bar" role="toolbar" aria-label="Acciones del bloque" style={barStyle(boxes.selected)}>
            {ACTIONS.map((a) => (
              <button
                key={a.action}
                type="button"
                className={`cmsed-bar__btn${a.action === 'add-after' ? ' cmsed-bar__btn--add' : ''}`}
                title={a.title}
                aria-label={a.title}
                onClick={() => onAction(a.action, selectedId)}
              >
                {a.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
