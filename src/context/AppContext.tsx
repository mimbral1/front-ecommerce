import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useStoredState } from '@/lib/useStoredState'
import type { Customer, PriceView, SalesMode } from '@/types'
import { DEFAULT_COMUNA } from '@/data/comunas'

interface AppState {
  /** Modo de venta DERIVADO del cliente: B2C por defecto, B2B solo si la
   *  sesión es de una cuenta de venta empresa. No se puede cambiar a mano. */
  mode: SalesMode
  customer: Customer | null
  login: (customer: Customer) => void
  logout: () => void
  /** Comuna de despacho seleccionada (afecta precio y plazo de entrega). */
  comuna: string
  setComuna: (comuna: string) => void
  /** Preferencia B2B de visualización de precios: neto / bruto / ambos. */
  priceView: PriceView
  setPriceView: (view: PriceView) => void
}

const AppContext = createContext<AppState | undefined>(undefined)
const CUSTOMER_KEY = 'mimbral.customer'
const COMUNA_KEY = 'mimbral.comuna'
const PRICEVIEW_KEY = 'mimbral.priceview'

export function AppProvider({ children }: { children: ReactNode }) {
  // Seguro para SSR: lo guardado se carga después de hidratar (ver useStoredState).
  const [customer, setCustomer] = useStoredState<Customer | null>(CUSTOMER_KEY, null, { remove: (c) => !c })
  const [comuna, setComunaState] = useStoredState<string>(COMUNA_KEY, DEFAULT_COMUNA)
  const [priceView, setPriceViewState] = useStoredState<PriceView>(PRICEVIEW_KEY, 'neto')

  // El modo lo determina la cuenta: empresa => b2b; en cualquier otro caso b2c.
  const mode: SalesMode = customer?.type === 'b2b' ? 'b2b' : 'b2c'

  const login = (next: Customer) => setCustomer(next)
  const logout = () => setCustomer(null)
  const setComuna = (next: string) => setComunaState(next)
  const setPriceView = (next: PriceView) => setPriceViewState(next)

  const value = useMemo<AppState>(() => ({ mode, customer, login, logout, comuna, setComuna, priceView, setPriceView }), [mode, customer, comuna, priceView])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppState {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp debe usarse dentro de <AppProvider>')
  return ctx
}
