import type { Product } from '@/types'

/**
 * Texto que se lee en voz alta en la ficha («Escuchar descripción general»):
 * nombre, marca y la descripción del catálogo. Sin descripción devuelve '' y
 * el botón no aparece.
 */

/** «TALADRO PERCUTOR GSB550 RE + 3 BROCAS» → «Taladro percutor GSB550 RE más 3 brocas». */
export function speakable(text: string): string {
  const words = text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+\+\s+/g, ' más ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
  // Las palabras con números (modelos, medidas) y las siglas cortas quedan
  // como vienen; el resto se pasa a minúscula para que no se lea deletreado.
  const out = words.map((w) => (/\d/.test(w) || (w.length <= 3 && /^[A-ZÁÉÍÓÚÑ]+$/.test(w)) ? w : w.toLowerCase()))
  const s = out.join(' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** La descripción se lee como viene (sólo sin etiquetas HTML ni espacios de más). */
function plain(text: string): string {
  return text.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
}

export function productSpeech(product: Product): string {
  const desc = product.description ? plain(product.description) : ''
  if (!desc) return ''
  const parts: string[] = [`${speakable(product.name)}.`]
  // «Mimbral» es lo que el front pone cuando el catálogo no trae marca: no se lee.
  if (product.brand && product.brand.toLowerCase() !== 'mimbral') parts.push(`Marca ${speakable(product.brand)}.`)
  parts.push(/[.!?]$/.test(desc) ? desc : `${desc}.`)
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
