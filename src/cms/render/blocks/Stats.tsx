import type { StatsBlock } from '../../blocks'
import { useSectionMark } from '../../editor/context'

/** Cifras destacadas (Nosotros). */
export default function StatsSection({ data, sectionId }: { data: StatsBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  return (
    <section className="about-stats" {...mark}>
      {data.items.map((s) => (
        <div className="stat" key={s.label}>
          <strong>{s.value}</strong>
          <span>{s.label}</span>
        </div>
      ))}
    </section>
  )
}
