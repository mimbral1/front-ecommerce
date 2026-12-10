import type { RichTextBlock } from '../../blocks'
import RichText from '../RichText'
import { useSectionMark } from '../../editor/context'

/** Texto con título y ancla (Proveedores, Sustentabilidad…). */
export default function RichTextSection({ data, sectionId }: { data: RichTextBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  return (
    <section className="aboutitem" id={data.anchorId} {...mark}>
      {data.title && <h2 className="section-title">{data.title}</h2>}
      <RichText body={data.body} />
    </section>
  )
}
