import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'

/**
 * Estado persistido en localStorage, seguro para SSR (Next).
 *
 * Leer localStorage en el inicializador de `useState` rompe la hidratación:
 * en el servidor no hay localStorage (queda el valor por defecto) y en el
 * navegador sí (queda lo guardado), así que el HTML del servidor y el primer
 * render del cliente difieren. Ej.: con un producto en el carro, el servidor
 * no pinta el globito del carro y el cliente sí → "Hydration failed".
 *
 * Aquí el primer render usa SIEMPRE `initial` (igual en servidor y cliente) y
 * lo guardado se carga al montar. No se escribe nada hasta haber leído, para
 * no pisar lo guardado con el valor por defecto.
 *
 * `remove`: si devuelve true para el valor, se borra la clave en vez de
 * guardarla (p. ej. cliente null al cerrar sesión).
 */
export function useStoredState<T>(
  key: string,
  initial: T,
  opts: { remove?: (value: T) => boolean } = {},
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [value, setValue] = useState<T>(initial)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) setValue(JSON.parse(raw) as T)
    } catch {
      /* clave corrupta o sin acceso a storage: se queda el valor por defecto */
    }
    setLoaded(true)
  }, [key])

  const { remove } = opts
  useEffect(() => {
    if (!loaded) return
    try {
      if (remove?.(value)) localStorage.removeItem(key)
      else localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* sin acceso a storage (modo privado, cuota): no se persiste */
    }
    // `remove` es una función de configuración; no debe disparar escrituras.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, value, loaded])

  return [value, setValue, loaded]
}
