import { Link } from '@/nav'
import Icon from '@/components/Icon'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import type { CategoryGridBlock } from '../../blocks'
import { useSectionMark } from '../../editor/context'

/** Categorías principales del catálogo (árbol real; lista local sin BFF). */
export default function CategoryGridSection({ data, sectionId }: { data: CategoryGridBlock; sectionId?: string }) {
  const mark = useSectionMark(sectionId)
  const { roots } = useCategoryTree()
  const list = data.limit ? roots.slice(0, data.limit) : roots
  const title = <h2 className="section-title">{data.title}</h2>
  return (
    <section className="catgrid" {...mark}>
      <div className="row__head">
        {data.subtitle ? <div>{title}<p className="section-subtitle">{data.subtitle}</p></div> : title}
      </div>
      <div className="catgrid__items">
        {list.map((c) => (
          <Link key={c.id} to={c.href} className="catgrid__item">
            <span className="catgrid__icon"><Icon name={c.icon} /></span>
            <span>{c.name}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}
