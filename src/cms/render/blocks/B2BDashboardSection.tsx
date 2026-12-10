import B2BDashboard from '@/components/B2BDashboard'
import { useApp } from '@/context/AppContext'
import { useSectionMark } from '../../editor/context'

/** Panel de la cuenta empresa (portada de Empresas con sesión). */
export default function B2BDashboardSection({ sectionId }: { data: Record<string, never>; sectionId?: string }) {
  const { customer } = useApp()
  const mark = useSectionMark(sectionId)
  return customer ? <B2BDashboard customer={customer} {...mark} /> : null
}
