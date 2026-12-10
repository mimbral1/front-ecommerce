import B2BDashboard from '@/components/B2BDashboard'
import { useApp } from '@/context/AppContext'

/** Panel de la cuenta empresa (portada de Empresas con sesión). */
export default function B2BDashboardSection(_props: { data: Record<string, never> }) {
  const { customer } = useApp()
  return customer ? <B2BDashboard customer={customer} /> : null
}
