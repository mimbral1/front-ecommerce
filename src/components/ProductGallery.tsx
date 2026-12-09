import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from 'react'
import { createPortal } from 'react-dom'
import type { Product } from '@/types'
import ProductImage from './ProductImage'
import Icon from './Icon'

/** Miniaturas a la vista en la columna; con más fotos, la última es «+N Ver todo». */
const MAX_THUMBS = 7

interface Props {
  product: Product
  /** Acciones que flotan sobre la foto (compartir, favorito). La lupa la pone la galería. */
  actions?: ReactNode
  /** Lo que va bajo la foto principal (p. ej. «Escuchar descripción general»). */
  footer?: ReactNode
}

/**
 * Galería de la ficha (estilo Walmart): columna de miniaturas a la izquierda,
 * foto grande con flechas y acciones encima, y visor a pantalla completa
 * («Ver todo» / lupa). En móvil las miniaturas pasan abajo, en fila.
 * Sin fotos reales se muestran las 3 vistas de color de siempre.
 */
export default function ProductGallery({ product, actions, footer }: Props) {
  const photos = product.imageUrls?.length ? product.imageUrls : product.imageUrl ? [product.imageUrl] : []
  const count = photos.length || 3
  const [view, setView] = useState(0)
  const [viewer, setViewer] = useState(false)
  const shown = Math.min(view, count - 1)
  const at = (v: number) => (photos.length ? { ...product, imageUrl: photos[v] } : product)
  const label = (v: number) => (photos.length ? `Foto ${v + 1} de ${photos.length}` : `Vista ${v + 1}`)
  const go = (v: number) => setView((v + count) % count)

  // Con otro producto vuelve a la primera foto.
  useEffect(() => setView(0), [product.id])

  // Deslizar con el dedo sobre la foto (móvil).
  const touchX = useRef<number | null>(null)
  const onTouchStart = (e: TouchEvent) => { touchX.current = e.touches[0].clientX }
  const onTouchEnd = (e: TouchEvent) => {
    if (touchX.current === null) return
    const dx = e.changedTouches[0].clientX - touchX.current
    touchX.current = null
    if (Math.abs(dx) > 40) go(shown + (dx < 0 ? 1 : -1))
  }

  const overflow = count > MAX_THUMBS
  const thumbs = overflow ? MAX_THUMBS - 1 : count

  return (
    <div className={count > 1 ? 'pgal' : 'pgal pgal--single'}>
      {count > 1 && (
        <div className="pgal__thumbs" role="list">
          {Array.from({ length: thumbs }, (_, v) => (
            <button
              key={photos[v] ?? v}
              role="listitem"
              className={`pgal__thumb ${shown === v ? 'is-active' : ''}`}
              onClick={() => setView(v)}
              onMouseEnter={() => setView(v)}
              aria-label={label(v)}
              aria-current={shown === v}
            >
              <ProductImage product={at(v)} variant={v} className="pgal__thumb-img" />
            </button>
          ))}
          {overflow && (
            <button
              role="listitem"
              className={`pgal__thumb pgal__more ${shown >= thumbs ? 'is-active' : ''}`}
              onClick={() => { setView(thumbs); setViewer(true) }}
              aria-label={`Ver las ${count} fotos`}
            >
              <ProductImage product={at(thumbs)} variant={thumbs} className="pgal__thumb-img" />
              <span className="pgal__more-txt"><strong>+{count - thumbs}</strong> Ver todo</span>
            </button>
          )}
        </div>
      )}

      <div className="pgal__main">
        <div className="pgal__stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <button className="pgal__open" onClick={() => setViewer(true)} aria-label={`Ampliar ${label(shown).toLowerCase()}`}>
            <ProductImage key={photos[shown] ?? shown} product={at(shown)} variant={shown} className="pdp__img" />
          </button>
          <div className="pgal__actions">
            {actions}
            <button className="pdp__iconbtn" onClick={() => setViewer(true)} aria-label="Ampliar foto">
              <Icon name="zoom" />
            </button>
          </div>
          {count > 1 && shown > 0 && (
            <button className="pgal__arrow pgal__arrow--prev" onClick={() => go(shown - 1)} aria-label="Foto anterior">
              <Icon name="chevron" className="ic--flip" />
            </button>
          )}
          {count > 1 && shown < count - 1 && (
            <button className="pgal__arrow pgal__arrow--next" onClick={() => go(shown + 1)} aria-label="Foto siguiente">
              <Icon name="chevron" />
            </button>
          )}
          {count > 1 && <span className="pgal__count" aria-hidden>{shown + 1} / {count}</span>}
        </div>
        {footer}
      </div>

      {/* Al body: dentro de la galería (sticky) quedaba bajo el encabezado. */}
      {viewer && createPortal(
        <PhotoViewer
          count={count}
          index={shown}
          onIndex={setView}
          onClose={() => setViewer(false)}
          render={(v, cls) => <ProductImage key={photos[v] ?? v} product={at(v)} variant={v} className={cls} />}
          title={product.name}
        />,
        document.body,
      )}
    </div>
  )
}

interface ViewerProps {
  count: number
  index: number
  onIndex: (v: number) => void
  onClose: () => void
  render: (v: number, className: string) => ReactNode
  title: string
}

/** Visor a pantalla completa: flechas, teclado (← → Esc) y miniaturas abajo. */
function PhotoViewer({ count, index, onIndex, onClose, render, title }: ViewerProps) {
  const go = (v: number) => onIndex((v + count) % count)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(index + 1)
      else if (e.key === 'ArrowLeft') go(index - 1)
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, count])

  return (
    <div className="pview" role="dialog" aria-modal="true" aria-label={`Fotos de ${title}`} onClick={onClose}>
      <div className="pview__box" onClick={(e) => e.stopPropagation()}>
        <div className="pview__head">
          <span className="pview__title">{title}</span>
          <span className="pview__count">{index + 1} / {count}</span>
          <button className="pview__close" onClick={onClose} aria-label="Cerrar"><Icon name="close" /></button>
        </div>
        <div className="pview__stage">
          {render(index, 'pview__img')}
          {count > 1 && (
            <>
              <button className="pgal__arrow pgal__arrow--prev" onClick={() => go(index - 1)} aria-label="Foto anterior">
                <Icon name="chevron" className="ic--flip" />
              </button>
              <button className="pgal__arrow pgal__arrow--next" onClick={() => go(index + 1)} aria-label="Foto siguiente">
                <Icon name="chevron" />
              </button>
            </>
          )}
        </div>
        {count > 1 && (
          <div className="pview__thumbs">
            {Array.from({ length: count }, (_, v) => (
              <button key={v} className={`pgal__thumb ${index === v ? 'is-active' : ''}`} onClick={() => onIndex(v)} aria-label={`Foto ${v + 1} de ${count}`}>
                {render(v, 'pgal__thumb-img')}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
