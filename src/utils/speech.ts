import type { Product } from '@/types'

/**
 * Texto que se lee en voz alta en la ficha («Escuchar descripción general»).
 * Sólo usa datos que la ficha ya muestra: nombre, marca, precio, promoción con
 * su término, disponibilidad, unidad de venta, características y, cuando el
 * catálogo la tenga, la descripción. No agrega afirmaciones propias.
 */

interface SpeechPrice {
  /** Precio que se cobra (con IVA en hogar). */
  unitGross: number
  unitNet: number
  /** Precio normal con IVA (para «antes»). */
  listGross: number
  /** 0..1 */
  discount: number
}

/** «TALADRO PERCUTOR GSB550 RE + 3 BROCAS» → «Taladro percutor GSB550 RE más 3 brocas». */
export function speakable(text: string): string {
  const words = text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+\+\s+/g, ' más ')
    .replace(/\bdcto\.?/gi, 'de descuento')
    .replace(/(\d)\s*%/g, '$1 por ciento')
    .replace(/\s*·\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
  // Las palabras con números (modelos, medidas) y las siglas cortas quedan
  // como vienen; el resto se pasa a minúscula para que no se lea deletreado.
  const out = words.map((w) => (/\d/.test(w) || (w.length <= 3 && /^[A-ZÁÉÍÓÚÑ]+$/.test(w)) ? w : w.toLowerCase()))
  const s = out.join(' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const pesos = (n: number) => `${Math.round(n)} pesos`

export function productSpeech(product: Product, price: SpeechPrice, mode: 'b2c' | 'b2b', now = Date.now()): string {
  const parts: string[] = [`${speakable(product.name)}.`]

  // «Mimbral» es lo que el front pone cuando el catálogo no trae marca: no se lee.
  if (product.brand && product.brand.toLowerCase() !== 'mimbral') parts.push(`Marca ${speakable(product.brand)}.`)

  if (product.priceUnavailable) {
    parts.push('Precio no disponible por ahora.')
  } else if (mode === 'b2b') {
    parts.push(`Precio neto empresa: ${pesos(price.unitNet)} más IVA.`)
  } else if (price.discount > 0) {
    parts.push(`Precio oferta: ${pesos(price.unitGross)}, antes ${pesos(price.listGross)}. ${Math.round(price.discount * 100)} por ciento de descuento.`)
  } else {
    parts.push(`Precio: ${pesos(price.unitGross)}.`)
  }

  for (const label of product.promoLabels ?? []) parts.push(`${speakable(label)}.`)

  const end = product.promoEndsAt ? Date.parse(product.promoEndsAt) : NaN
  if (Number.isFinite(end) && end > now) {
    const fecha = new Date(end).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', timeZone: 'America/Santiago' })
    parts.push(`Oferta válida hasta el ${fecha}.`)
  }

  parts.push(product.stock > 0 ? 'Disponible.' : 'Sin stock por el momento.')
  if (product.unit && !/^un/i.test(product.unit)) parts.push(`Se vende por ${product.unit.toLowerCase()}.`)

  const specs = Object.entries(product.specs ?? {}).filter(([, v]) => String(v).trim())
  if (specs.length) parts.push(`Características: ${specs.slice(0, 6).map(([k, v]) => `${k}, ${v}`).join('. ')}.`)

  const desc = product.description ? speakable(product.description) : ''
  if (desc) parts.push(`Descripción: ${desc}${/[.!?]$/.test(desc) ? '' : '.'}`)

  return parts.join(' ')
}

/** Trozos cortos (por oración) para que el navegador no corte lecturas largas. */
export function speechChunks(text: string, max = 180): string[] {
  const out: string[] = []
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    let rest = sentence.trim()
    while (rest.length > max) {
      const cut = rest.lastIndexOf(',', max)
      const at = cut > 40 ? cut + 1 : rest.lastIndexOf(' ', max) > 40 ? rest.lastIndexOf(' ', max) : max
      out.push(rest.slice(0, at).trim())
      rest = rest.slice(at).trim()
    }
    if (rest) out.push(rest)
  }
  return out
}

/** Segundos estimados de lectura en español a velocidad normal. */
export function speechSeconds(text: string): number {
  return Math.max(3, Math.round(text.length / 14))
}

export function mmss(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
