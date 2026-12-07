/**
 * Estado de sesión que el front envía como contexto al BFF.
 *
 * - `sessionId`: identidad anónima estable por navegador. El BFF la usa para
 *   asociar carrito y comportamiento antes del login.
 * - `cartId`: referencia al carrito abierto en cart-service (vía BFF).
 *
 * Ambos persisten en localStorage (wrappers seguros de `storage.ts`). En SSR
 * no hay navegador: `sessionId()` devuelve '' y el cliente HTTP omite el
 * header. En la F4 de la migración a Next.js la sesión pasa a cookies
 * (`lib/cookies.ts`) para que el servidor también la conozca.
 */
import { STORAGE_KEYS, hasBrowserStorage, storageGet, storageSet } from './storage'

/**
 * UUID v4. `crypto.randomUUID` solo existe en contextos seguros (https o
 * localhost): abierto por http con una IP de la red (p. ej. un ambiente de QA)
 * no está, y lanzar aquí hacía fallar TODA llamada al BFF antes de salir, con
 * lo que cada pantalla caía en silencio a los datos de ejemplo.
 * `crypto.getRandomValues` sí está disponible fuera de contextos seguros.
 */
function newUuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40 // versión 4
  b[8] = (b[8] & 0x3f) | 0x80 // variante RFC 4122
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Sesión anónima estable por navegador. '' en SSR (sin sesión que enviar). */
export function sessionId(): string {
  if (!hasBrowserStorage()) return ''
  let id = storageGet(STORAGE_KEYS.SESSION_ID)
  if (!id) {
    id = newUuid()
    storageSet(STORAGE_KEYS.SESSION_ID, id)
  }
  return id
}

/** cartId activo (o null si aún no hay carrito en el BFF / estamos en SSR). */
export function getCartId(): string | null {
  return storageGet(STORAGE_KEYS.CART_ID)
}

/** Fija/limpia el cartId activo (no-op en SSR). */
export function setCartId(id: string | null): void {
  storageSet(STORAGE_KEYS.CART_ID, id)
}
