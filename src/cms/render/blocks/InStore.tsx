import { useMemo, useState } from 'react'
import Icon from '@/components/Icon'
import type { InStoreBlock } from '../../blocks'
import { QuickCards } from './LinkCards'
import { ServicesGrid } from './FeatureList'
import { useSectionMark } from '../../editor/context'

type Store = { id: string; name: string; addr: string; comuna: string; open: boolean; hours: string }

/** Tiendas (siguen en código, como hoy). */
const STORES: Store[] = [
  { id: 's1', name: 'Mimbral Santiago Centro', addr: "Av. L. B. O'Higgins 1234, Santiago", comuna: 'Santiago', open: true, hours: '08:30 a 20:30 horas' },
  { id: 's2', name: 'Mimbral Providencia', addr: 'Av. Providencia 2120, Providencia', comuna: 'Providencia', open: true, hours: '09:00 a 21:00 horas' },
  { id: 's3', name: 'Mimbral Maipú', addr: 'Av. Pajaritos 2890, Maipú', comuna: 'Maipú', open: true, hours: '09:00 a 21:00 horas' },
  { id: 's4', name: 'Mimbral La Florida', addr: 'Av. Vicuña Mackenna 7500, La Florida', comuna: 'La Florida', open: true, hours: '09:00 a 21:00 horas' },
  { id: 's5', name: 'Mimbral Las Condes', addr: 'Av. Las Condes 12422, Las Condes', comuna: 'Las Condes', open: true, hours: '09:00 a 21:00 horas' },
  { id: 's6', name: 'Mimbral Talca', addr: 'Plaza Maule, Av. 2 Norte 3344, Talca', comuna: 'Talca', open: true, hours: '08:30 a 20:30 horas' },
  { id: 's7', name: 'Mimbral Talca Colín', addr: 'Av. Colín 635, Talca', comuna: 'Talca', open: false, hours: '09:00 a 20:00 horas' },
  { id: 's8', name: 'Mimbral Concepción', addr: 'Autopista Concepción-Talcahuano 8900', comuna: 'Concepción', open: true, hours: '09:00 a 21:00 horas' },
  { id: 's9', name: 'Mimbral Rancagua', addr: 'Av. República de Chile 011, Rancagua', comuna: 'Rancagua', open: true, hours: '09:00 a 20:30 horas' },
  { id: 's10', name: 'Mimbral Viña del Mar', addr: 'Av. Limache 3119, Viña del Mar', comuna: 'Viña del Mar', open: true, hours: '09:00 a 21:00 horas' },
  { id: 's11', name: 'Mimbral Antofagasta', addr: 'Av. Antonio Rendic 6852, Antofagasta', comuna: 'Antofagasta', open: true, hours: '09:00 a 21:00 horas' },
  { id: 's12', name: 'Mimbral Valparaíso', addr: 'Yungay 2516, Valparaíso', comuna: 'Valparaíso', open: false, hours: '09:00 a 20:00 horas' },
]

/** «Modo en tienda»: tienda elegida, accesos rápidos, servicios y selector de tienda. */
export default function InStoreSection({ data, sectionId }: { data: InStoreBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const [storeId, setStoreId] = useState('s6')
  const [picker, setPicker] = useState(false)
  const [query, setQuery] = useState('')
  const store = STORES.find((s) => s.id === storeId) ?? STORES[0]

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return STORES
    return STORES.filter((s) => s.name.toLowerCase().includes(q) || s.comuna.toLowerCase().includes(q) || s.addr.toLowerCase().includes(q))
  }, [query])

  return (
    <div className="entienda" {...mark}>
      <header className="et-hero">
        <span className="et-hero__eyebrow">Estás en modo en tienda:</span>
        <h1>{store.name}</h1>
        <p className="et-hero__addr">{store.addr}</p>
        <button className="et-hero__change" onClick={() => { setPicker(true); setQuery('') }}>Cambiar tienda</button>
        <div className="et-hero__status">
          <span className={`et-badge ${store.open ? 'is-open' : 'is-closed'}`}>{store.open ? 'Abierto' : 'Cerrado'}</span>
          <span className="et-hero__hours">Horario: {store.hours}</span>
        </div>
      </header>

      {data.quick && data.quick.length > 0 && <QuickCards items={data.quick} />}

      <ServicesGrid title={data.servicesTitle} items={data.services} />

      {picker && (
        <div className="et-picker">
          <header className="et-picker__head">
            <button className="et-picker__back" onClick={() => setPicker(false)} aria-label="Volver"><Icon name="chevron" className="ic--flip" /></button>
            <span className="et-picker__title">Elegir tienda</span>
            <button className="et-picker__close" onClick={() => setPicker(false)} aria-label="Cerrar"><Icon name="close" /></button>
          </header>
          <div className="et-picker__search">
            <Icon name="search" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar tienda" autoFocus />
          </div>
          <div className="et-picker__list">
            {filtered.map((s) => (
              <button key={s.id} className={`et-picker__item ${s.id === storeId ? 'is-active' : ''}`} onClick={() => { setStoreId(s.id); setPicker(false) }}>
                <strong>{s.name}</strong>
                <span>{s.addr}</span>
              </button>
            ))}
            {!filtered.length && <p className="et-picker__empty">No encontramos tiendas para “{query}”.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
