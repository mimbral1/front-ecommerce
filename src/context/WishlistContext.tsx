import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useStoredState } from '@/lib/useStoredState'

interface WishlistState {
  ids: string[]
  has: (id: string) => boolean
  toggle: (id: string) => void
  count: number
}

const WishlistContext = createContext<WishlistState | undefined>(undefined)
const KEY = 'mimbral.wishlist'

export function WishlistProvider({ children }: { children: ReactNode }) {
  // Seguro para SSR: lo guardado se carga después de hidratar (ver useStoredState).
  const [ids, setIds] = useStoredState<string[]>(KEY, [])

  const toggle = (id: string) =>
    setIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const value = useMemo<WishlistState>(
    () => ({ ids, has: (id) => ids.includes(id), toggle, count: ids.length }),
    [ids],
  )

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export function useWishlist(): WishlistState {
  const ctx = useContext(WishlistContext)
  if (!ctx) throw new Error('useWishlist debe usarse dentro de <WishlistProvider>')
  return ctx
}
