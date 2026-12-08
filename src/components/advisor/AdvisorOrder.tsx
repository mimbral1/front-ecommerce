import { useEffect, useState } from 'react'
import { Link } from '@/nav'
import Icon from '../Icon'
import { isBffEnabled } from '@/api/web-bff.client'
import { fetchOrders, fetchOrderTracking } from '@/api/orders.api'
import type { BffOrderDetail, BffOrderSummary } from '@/api/types'
import { safeExternalUrl, type BlockOf, type OrderStatusView } from './advisor.types'

const fmtDate = (iso: string | null | undefined): string | null => {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' })
}

const DELIVERY_LABEL: Record<string, string> = { DESPACHO: 'Despacho a domicilio', RETIRO: 'Retiro en tienda' }

/**
 * Pedidos del cliente autenticado (bloque `order_status`). Los datos ya
 * vienen verificados por el backend (oms-service, propiedad por la sesión);
 * aquí solo se muestran. Varios despachos = entrega parcial.
 */
export function OrderStatus({ block }: { block: BlockOf<'order_status'> }) {
  const orders = block.orders.filter((o): o is OrderStatusView => !!o && typeof o.orderNumber === 'string')
  if (!orders.length) return <p className="adv-note">No encontré pedidos para mostrar.</p>
  const checked = block.checkedAt ? new Date(block.checkedAt) : null
  return (
    <section className="adv-orders" aria-label="Estado de tus pedidos">
      {orders.map((o) => {
        const shipments = Array.isArray(o.shipments) ? o.shipments : []
        const partial = shipments.length > 1
        return (
          <article key={o.orderNumber} className={`adv-box adv-order${o.needsAttention ? ' adv-order--attention' : ''}`}>
            <header className="adv-order__head">
              <div>
                <span className="adv-order__num">
                  <Icon name="box" /> Pedido {o.orderNumber}
                </span>
                {fmtDate(o.createdAt) && <span className="adv-meta">Comprado el {fmtDate(o.createdAt)}</span>}
              </div>
              <span className={`adv-status${o.needsAttention ? ' adv-status--warn' : ''}`}>{o.status?.label ?? 'Sin estado'}</span>
            </header>
            {o.status?.description && <p className="adv-order__desc">{o.status.description}</p>}
            {o.needsAttention && (
              <p className="adv-note adv-note--warn">
                <Icon name="bell" /> Este pedido requiere atención. Un ejecutivo puede ayudarte.
              </p>
            )}
            {partial && <p className="adv-note">Tu pedido se entrega en {shipments.length} partes.</p>}
            {shipments.length > 0 && (
              <ol className="adv-shipments">
                {shipments.map((s, i) => {
                  const tracking = safeExternalUrl(s.trackingUrl)
                  const date = fmtDate(s.deliveryDate)
                  return (
                    <li key={s.shipmentCode || i} className="adv-shipment">
                      <div className="adv-shipment__top">
                        <strong>
                          {partial ? `Parte ${i + 1} de ${shipments.length} · ` : ''}
                          {DELIVERY_LABEL[s.deliveryType] ?? s.deliveryType}
                        </strong>
                        <span className="adv-status">{s.status?.label ?? 'Sin estado'}</span>
                      </div>
                      <span className="adv-meta">
                        {date ? `${s.deliveryType === 'RETIRO' ? 'Retiro' : 'Entrega'}: ${date}` : 'Fecha por confirmar'}
                        {s.carrier ? ` · ${s.carrier}` : ''}
                        {s.trackingNumber ? ` · N° seguimiento ${s.trackingNumber}` : ''}
                      </span>
                      {tracking && (
                        <a className="adv-extlink" href={tracking} target="_blank" rel="noopener noreferrer">
                          Seguir envío <Icon name="chevron" />
                          <span className="sr-only"> (se abre en otra pestaña)</span>
                        </a>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
          </article>
        )
      })}
      {checked && !Number.isNaN(checked.getTime()) && (
        <p className="adv-note">
          Consultado a las {checked.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false })} · Detalle completo en <Link to="/mis-pedidos">Mis pedidos</Link>.
        </p>
      )}
    </section>
  )
}

/** Reclamo o devolución registrado/consultado para el cliente verificado. */
export function CaseStatus({ block }: { block: BlockOf<'case_status'> }) {
  const steps = Array.isArray(block.nextSteps) ? block.nextSteps.filter((s) => typeof s === 'string') : []
  return (
    <section className="adv-box adv-case" aria-label={block.kind === 'return' ? 'Estado de tu devolución' : 'Estado de tu reclamo'}>
      <header className="adv-order__head">
        <span className="adv-order__num">
          <Icon name={block.kind === 'return' ? 'return' : 'doc'} /> {block.kind === 'return' ? 'Devolución' : 'Reclamo'} {block.caseId}
        </span>
        <span className="adv-status">{block.label}</span>
      </header>
      {block.orderNumber && <span className="adv-meta">Pedido {block.orderNumber}</span>}
      {steps.length > 0 && (
        <>
          <p className="adv-group__title">Próximos pasos</p>
          <ol className="adv-list">
            {steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}

type LegacyState =
  | { kind: 'loading' }
  | { kind: 'sign_in' }
  | { kind: 'unavailable' }
  | { kind: 'orders'; orders: BffOrderSummary[]; tracking?: BffOrderDetail['fulfillment'] | null }

/**
 * Bloque legacy `order_lookup`: el asistente NO trae el pedido; este
 * componente lo pide a web-bff con la sesión del propio cliente (web-bff
 * valida que sea suyo). Sin sesión pide ingresar. Nunca muestra pedidos de
 * ejemplo.
 */
export function OrderLookup({ block }: { block: BlockOf<'order_lookup'> }) {
  const [state, setState] = useState<LegacyState>(() =>
    block.scope === 'sign_in_required' ? { kind: 'sign_in' } : isBffEnabled() ? { kind: 'loading' } : { kind: 'unavailable' },
  )

  useEffect(() => {
    if (block.scope !== 'customer_session' || !isBffEnabled()) return
    let cancelled = false
    const wanted = typeof block.orderNumber === 'string' ? block.orderNumber.trim() : ''
    fetchOrders()
      .then(async (orders) => {
        const list = wanted ? orders.filter((o) => o.orderId === wanted) : orders.slice(0, 3)
        const tracking = wanted && list.length && block.view === 'tracking' ? await fetchOrderTracking(wanted).catch(() => null) : undefined
        if (!cancelled) setState({ kind: 'orders', orders: list, tracking })
      })
      .catch((e: { status?: number }) => {
        if (!cancelled) setState(e?.status === 401 || e?.status === 403 ? { kind: 'sign_in' } : { kind: 'unavailable' })
      })
    return () => {
      cancelled = true
    }
  }, [block.scope, block.orderNumber, block.view])

  if (state.kind === 'loading') return <p className="adv-note">Consultando tus pedidos…</p>
  if (state.kind === 'sign_in')
    return (
      <div className="adv-warning">
        <Icon name="user" />
        <p>
          Para ver un pedido necesitas <Link to="/ingresar">ingresar a tu cuenta</Link>. Por seguridad no muestro pedidos solo con el RUT o el número.
          También puedes revisar <Link to="/seguimiento">el seguimiento</Link>.
        </p>
      </div>
    )
  if (state.kind === 'unavailable')
    return (
      <p className="adv-note">
        No pude consultar tus pedidos en este momento. Revísalos en <Link to="/mis-pedidos">Mis pedidos</Link>.
      </p>
    )
  if (!state.orders.length)
    return (
      <p className="adv-note">
        {block.orderNumber ? `No encontré el pedido ${block.orderNumber} en tu cuenta.` : 'No tienes pedidos recientes.'} <Link to="/mis-pedidos">Ver Mis pedidos</Link>
      </p>
    )
  const trackingUrl = safeExternalUrl(state.tracking?.trackingUrl)
  return (
    <ul className="adv-items">
      {state.orders.map((o) => (
        <li key={o.orderId} className="adv-item">
          <div className="adv-item__img adv-item__img--icon">
            <Icon name="box" />
          </div>
          <div className="adv-item__body">
            <div className="adv-item__top">
              <strong>{o.orderId}</strong>
              <span>{o.statusLabel}</span>
            </div>
            <span className="adv-meta">
              {(o.createdAt ?? '').slice(0, 10)} · {o.itemCount} productos · {o.totalFormatted}
            </span>
            {state.tracking && (
              <span className="adv-meta">
                {state.tracking.method}: {state.tracking.statusLabel}
                {trackingUrl && (
                  <>
                    {' '}
                    ·{' '}
                    <a href={trackingUrl} target="_blank" rel="noopener noreferrer">
                      ver seguimiento
                    </a>
                  </>
                )}
              </span>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
