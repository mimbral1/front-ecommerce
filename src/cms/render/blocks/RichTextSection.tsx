import type { RichTextBlock } from '../../blocks'
import RichText from '../RichText'

/** Texto con título y ancla (Proveedores, Sustentabilidad…). */
export default function RichTextSection({ data }: { data: RichTextBlock }) {
  return (
    <section className="aboutitem" id={data.anchorId}>
      {data.title && <h2 className="section-title">{data.title}</h2>}
      <RichText body={data.body} />
    </section>
  )
}
