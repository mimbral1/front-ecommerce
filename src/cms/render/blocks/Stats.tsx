import type { StatsBlock } from '../../blocks'

/** Cifras destacadas (Nosotros). */
export default function StatsSection({ data }: { data: StatsBlock }) {
  return (
    <section className="about-stats">
      {data.items.map((s) => (
        <div className="stat" key={s.label}>
          <strong>{s.value}</strong>
          <span>{s.label}</span>
        </div>
      ))}
    </section>
  )
}
