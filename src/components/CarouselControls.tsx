import { useCmsEditor } from '@/cms/editor/context'
import { EDITOR_UI_ATTR } from '@/cms/editor/protocol'
import Icon from './Icon'

interface Props {
  n: number
  index: number
  go: (d: number) => void
  setIndex: (i: number) => void
  /** Con esto se dibuja además el botón que detiene el avance automático. */
  stopped?: boolean
  onToggleStopped?: () => void
}

/** Flechas y puntos de un carrusel (clases `carousel__*`). */
export default function CarouselControls({ n, index, go, setIndex, stopped, onToggleStopped }: Props) {
  // En el editor del CMS los clics sólo seleccionan el bloque; estos botones
  // quedan libres para poder ver cada diapositiva.
  const { active: editing } = useCmsEditor()
  const ui = editing ? { [EDITOR_UI_ATTR]: '' } : {}
  if (n <= 1) return null
  return (
    <>
      <button type="button" className="carousel__nav carousel__nav--prev" onClick={() => go(-1)} aria-label="Anterior" {...ui}>
        <Icon name="chevron" size={22} className="carousel__chev carousel__chev--prev" />
      </button>
      <button type="button" className="carousel__nav carousel__nav--next" onClick={() => go(1)} aria-label="Siguiente" {...ui}>
        <Icon name="chevron" size={22} className="carousel__chev" />
      </button>
      <div className="carousel__dots" {...ui}>
        {Array.from({ length: n }, (_, i) => (
          <button
            key={i}
            type="button"
            className={`carousel__dot ${i === index ? 'is-active' : ''}`}
            onClick={() => setIndex(i)}
            aria-label={`Ir al slide ${i + 1}`}
            aria-current={i === index || undefined}
          />
        ))}
        {onToggleStopped && !editing && (
          <button
            type="button"
            className="carousel__pause"
            onClick={onToggleStopped}
            aria-label={stopped ? 'Reanudar el avance automático' : 'Pausar el avance automático'}
          >
            <Icon name={stopped ? 'play' : 'pause'} size={12} />
          </button>
        )}
      </div>
    </>
  )
}
