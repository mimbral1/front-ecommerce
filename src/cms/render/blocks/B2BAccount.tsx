import { Link } from '@/nav'
import Icon from '@/components/Icon'
import { useApp } from '@/context/AppContext'
import { formatCLP, formatRut } from '@/utils/format'
import type { B2BAccountBlock } from '../../blocks'
import { useSectionMark } from '../../editor/context'

/** Resumen de la cuenta empresa (sólo empresa con sesión y línea de crédito). */
export default function B2BAccountSection({ data, sectionId }: { data: B2BAccountBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { customer } = useApp()
  if (!customer || customer.type !== 'b2b' || !customer.creditLine) return null

  return (
    <section className="account-dash" {...mark}>
      {data.title && <h2 className="section-title">{data.title}</h2>}
      <div className="dashgrid">
        <div className="dashcard">
          <span className="dashcard__label">Razón social</span>
          <strong>{customer.company}</strong>
          <span className="dashcard__sub">
            RUT {customer.rut ? formatRut(customer.rut) : '—'}
          </span>
        </div>
        <div className="dashcard">
          <span className="dashcard__label">Lista de precios</span>
          <strong>{customer.priceList ?? 'Mayorista A'}</strong>
          <span className="dashcard__sub">
            {Math.round((customer.corporateDiscount ?? 0) * 100)}% descuento corporativo
          </span>
        </div>
        <div className="dashcard">
          <span className="dashcard__label">Línea de crédito</span>
          <strong>{formatCLP(customer.creditLine)}</strong>
          <div className="creditbar">
            <span
              style={{
                width: `${Math.min(100, ((customer.creditUsed ?? 0) / customer.creditLine) * 100)}%`,
              }}
            />
          </div>
          <span className="dashcard__sub">
            Disponible {formatCLP(customer.creditLine - (customer.creditUsed ?? 0))}
          </span>
        </div>
      </div>
      <div className="dash-actions">
        <Link to="/mis-pedidos" className="btn btn--ghost"><Icon name="box" /> Mis pedidos</Link>
        <Link to="/cotizacion" className="btn btn--ghost"><Icon name="doc" /> Mis cotizaciones</Link>
        <a href="#facturas" className="btn btn--ghost"><Icon name="wallet" /> Facturas</a>
      </div>
    </section>
  )
}
