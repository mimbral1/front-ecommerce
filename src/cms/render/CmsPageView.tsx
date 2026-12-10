'use client'
import { useMemo, useState, type ReactNode } from 'react'
import { useAudience, useEditorPage } from '../editor/context'
import type { BlockType, CmsSection, PageHeroBlock, StorefrontPage } from '../blocks'
import CmsBlocks, { sectionsFor } from './CmsBlocks'
import { CmsPageDataProvider } from './CmsPageContext'

/** Bloques que ocupan todo el ancho (o traen su propio `.container`). */
const FULL_WIDTH: ReadonlySet<BlockType> = new Set<BlockType>([
  'hero-carousel', 'legal-doc', 'credit-request', 'in-store', 'b2b-dashboard',
])

function isFullWidth(s: CmsSection): boolean {
  if (s.type === 'page-hero') return (s.data as PageHeroBlock).variant !== 'b2b'
  return FULL_WIDTH.has(s.type)
}

/**
 * Página de contenido de la tienda armada con bloques del CMS (zona MAIN).
 *
 * Reproduce la estructura de las vistas originales: la cabecera azul va a
 * todo el ancho y los bloques seguidos van juntos dentro de un mismo
 * `<div className="container">`. Los bloques que traen su propio contenedor
 * (legal, crédito, «En tienda») van sueltos.
 */
export default function CmsPageView({ page: published }: { page: StorefrontPage }) {
  // En modo editor, el borrador del OMS para esta página (mismo slug).
  const page = useEditorPage(published)
  const { mode, hasSession } = useAudience()
  // Un bloque puede reemplazar la página entera (confirmación del crédito).
  const [replacement, setReplacement] = useState<ReactNode>(null)
  const pageData = useMemo(() => ({ replacePage: (node: ReactNode) => setReplacement(node) }), [])

  const sections = sectionsFor(page.sections, 'MAIN', mode, hasSession)
  const groups: Array<{ full: boolean; sections: CmsSection[] }> = []
  for (const s of sections) {
    const full = isFullWidth(s)
    const last = groups[groups.length - 1]
    if (last && !last.full && !full) last.sections.push(s)
    else groups.push({ full, sections: [s] })
  }

  const content = groups.map((g, i) =>
    g.full ? (
      <CmsBlocks key={i} sections={g.sections} />
    ) : (
      <div key={i} className="container">
        <CmsBlocks sections={g.sections} />
      </div>
    ),
  )

  return (
    <CmsPageDataProvider value={pageData}>
      {replacement ?? (content.length === 1 ? content[0] : <div>{content}</div>)}
    </CmsPageDataProvider>
  )
}
