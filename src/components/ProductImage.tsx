import { useState } from 'react'
import type { Product } from '@/types'
import { CategoryIcon } from './Icon'

/**
 * Imagen de producto autocontenida y confiable (sin depender de fotos remotas):
 * un tile con degradado de color único por producto (hue derivado del id) y el
 * icono de su categoría en blanco. Alto contraste, variado y profesional.
 */

interface Props {
  product: Product
  className?: string
  variant?: number
  /** Segunda foto, que aparece encima al pasar el cursor (sólo si hay foto principal). */
  hoverSrc?: string
}

function hueFor(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360
  return h
}

/** Degradados (claro → oscuro) de la paleta oficial: primarios y secundarios. */
export const TILE_PAIRS: ReadonlyArray<[string, string]> = [
  ['#284270', '#16253f'], // azul
  ['#d93a3a', '#911d1d'], // rojo
  ['#5f92de', '#4874a6'], // celeste
  ['#45914b', '#244c27'], // verde
  ['#e96737', '#c04f00'], // naranjo
  ['#785fdb', '#504899'], // morado
]

export default function ProductImage({ product, className, variant = 0, hoverSrc }: Props) {
  // Si el producto trae imagen real (BFF), se muestra; ante error se cae al tile.
  const [broken, setBroken] = useState(false)
  const [hoverBroken, setHoverBroken] = useState(false)
  const hue = (hueFor(product.id) + variant * 47) % 360
  if (product.imageUrl && !broken) {
    const alt = hoverSrc && hoverSrc !== product.imageUrl && !hoverBroken ? hoverSrc : undefined
    return (
      <div className={`pimg pimg--photo ${alt ? 'pimg--has-alt' : ''} ${className ?? ''}`} role="img" aria-label={product.name}>
        <img src={product.imageUrl} alt={product.name} loading="lazy" onError={() => setBroken(true)} />
        {alt && <img className="pimg__alt" src={alt} alt="" aria-hidden loading="lazy" onError={() => setHoverBroken(true)} />}
      </div>
    )
  }
  // Fondo del producto sin foto: un degradado de la paleta oficial de Mimbral
  // (antes un tono HSL al azar, fuera de marca). Siempre el mismo por producto.
  const [c1, c2] = TILE_PAIRS[hue % TILE_PAIRS.length]
  return (
    <div
      className={`pimg ${className ?? ''}`}
      style={{ ['--c1' as string]: c1, ['--c2' as string]: c2 }}
      role="img"
      aria-label={product.name}
    >
      <CategoryIcon id={product.categoryId} className="pimg__icon" />
    </div>
  )
}
