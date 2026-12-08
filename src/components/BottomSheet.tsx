import { useRef, type ReactNode } from 'react'
import Icon, { type IconName } from './Icon'
import { useFocusTrap } from '@/hooks/useFocusTrap'

interface Props {
  title: string
  icon?: IconName
  onClose: () => void
  children: ReactNode
}

/** Bottom sheet reutilizable (móvil) / modal centrado (desktop). */
export default function BottomSheet({ title, icon, onClose, children }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null)

  // Foco dentro del panel, Tab cíclico, Escape cierra y el foco vuelve al abrir.
  useFocusTrap(sheetRef, onClose)

  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div ref={sheetRef} tabIndex={-1} className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet__bar" />
        <header className={`sheet__head ${icon ? 'sheet__head--left' : ''}`}>
          {icon && <span className="sheet__head-ic"><Icon name={icon} /></span>}
          <span className="sheet__title">{title}</span>
          <button className="sheet__close" onClick={onClose} aria-label="Cerrar"><Icon name="close" /></button>
        </header>
        <div className="sheet__body">{children}</div>
      </div>
    </div>
  )
}
