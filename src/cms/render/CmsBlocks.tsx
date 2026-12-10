'use client'
import type { ComponentType } from 'react'
import { useApp } from '@/context/AppContext'
import type { BlockDataByType, BlockType, CmsSection, Zone } from '../blocks'
import { isVisibleFor } from './visibility'
import { BLOCK_COMPONENTS } from './registry'

export type BlockComponent<T extends BlockType> = ComponentType<{ data: BlockDataByType[T]; sectionId?: string }>

/**
 * Dibuja las secciones de una página del CMS, en orden, filtrando por zona y
 * por visibilidad (modo Personas/Empresas, invitado/cliente). Un tipo de
 * bloque desconocido se omite (la tienda no se rompe si el CMS trae uno nuevo).
 */
export default function CmsBlocks({ sections, zone = 'MAIN' }: { sections: CmsSection[]; zone?: Zone }) {
  const { mode, customer } = useApp()
  const hasSession = Boolean(customer)
  const list = sections
    .filter((s) => (s.zone ?? 'MAIN') === zone)
    .filter((s) => isVisibleFor(s.data?.visibility, mode, hasSession))
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  return (
    <>
      {list.map((s, i) => {
        const Comp = BLOCK_COMPONENTS[s.type] as BlockComponent<typeof s.type> | undefined
        if (!Comp) return null
        return (
          <div key={s.id ?? `${s.type}-${i}`} data-cms-section={s.id} data-cms-type={s.type}>
            <Comp data={s.data as never} sectionId={s.id} />
          </div>
        )
      })}
    </>
  )
}
