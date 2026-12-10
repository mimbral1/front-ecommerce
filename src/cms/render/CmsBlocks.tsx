'use client'
import { Fragment, type ComponentType } from 'react'
import { useApp } from '@/context/AppContext'
import type { BlockDataByType, BlockType, CmsSection, Zone } from '../blocks'
import { isVisibleFor } from './visibility'
import { BLOCK_COMPONENTS } from './registry'

export type BlockComponent<T extends BlockType> = ComponentType<{ data: BlockDataByType[T]; sectionId?: string }>

/** Secciones de una zona, visibles para este modo/sesión, en orden. */
export function sectionsFor(
  sections: CmsSection[],
  zone: Zone,
  mode: 'b2c' | 'b2b',
  hasSession: boolean,
): CmsSection[] {
  return sections
    .filter((s) => (s.zone ?? 'MAIN') === zone)
    .filter((s) => isVisibleFor(s.data?.visibility, mode, hasSession))
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
}

/**
 * Dibuja las secciones de una página del CMS, en orden, filtrando por zona y
 * por visibilidad (modo Personas/Empresas, invitado/cliente). Un tipo de
 * bloque desconocido se omite (la tienda no se rompe si el CMS trae uno nuevo).
 *
 * Sin envoltorio por sección: el CSS de la tienda usa selectores de hijo
 * directo (`.home > section`, `.home > .carousel`), así que cada bloque queda
 * como hijo directo de su contenedor, igual que en las vistas originales.
 */
export default function CmsBlocks({ sections, zone = 'MAIN' }: { sections: CmsSection[]; zone?: Zone }) {
  const { mode, customer } = useApp()
  const list = sectionsFor(sections, zone, mode, Boolean(customer))
  return (
    <>
      {list.map((s, i) => {
        const Comp = BLOCK_COMPONENTS[s.type] as unknown as BlockComponent<BlockType> | undefined
        if (!Comp) return null
        return (
          <Fragment key={s.id ?? `${s.type}-${i}`}>
            <Comp data={s.data as never} sectionId={s.id} />
          </Fragment>
        )
      })}
    </>
  )
}
