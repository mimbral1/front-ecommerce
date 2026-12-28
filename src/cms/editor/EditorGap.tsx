import type { ReactNode } from 'react'
import { useCmsEditor, type SectionMark } from './context'

/**
 * Hueco de un bloque que todavía no tiene qué mostrar. El cliente no ve nada;
 * en modo editor queda un recuadro que se puede seleccionar y completar.
 */
export default function EditorGap({ mark, children }: { mark: SectionMark; children: ReactNode }) {
  const { active } = useCmsEditor()
  return active ? <div className="cmsed-gap" {...mark}>{children}</div> : null
}
