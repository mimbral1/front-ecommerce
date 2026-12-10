'use client'
import { Component, type ReactNode } from 'react'
import { SECTION_ATTR } from './protocol'

interface Props {
  sectionId?: string
  type: string
  /** Al cambiar (datos nuevos del borrador) se vuelve a intentar dibujar. */
  resetKey: unknown
  children: ReactNode
}

/**
 * Sólo en modo editor: un bloque a medio editar (un campo vacío, una lista
 * sin ítems) no debe botar la tienda entera dentro del editor. Se muestra un
 * aviso en su lugar, seleccionable, y se reintenta con el próximo borrador.
 * No agrega elementos al DOM mientras el bloque se dibuja bien.
 */
export default class BlockBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false })
  }

  render() {
    if (!this.state.failed) return this.props.children
    const mark = this.props.sectionId ? { [SECTION_ATTR]: this.props.sectionId } : {}
    return (
      <div className="cmsed-broken" {...mark}>
        El bloque «{this.props.type}» no se puede mostrar con estos datos.
      </div>
    )
  }
}
