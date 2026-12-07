'use client'

import { Link } from '@/nav'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import Icon from '@/components/Icon'

export default function CategoriesPage() {
  // Categorías del catálogo (sólo activas, vía BFF); lista local si no hay BFF.
  const { roots } = useCategoryTree()
  return (
    <div className="container catspage">
      <h1 className="page-title">Categorías</h1>
      <p className="catspage__sub">Explora todo nuestro catálogo por categoría.</p>

      <div className="catspage__list">
        {roots.map((c) => {
          const subs = c.children
          return (
            <section className="catcard" key={c.id}>
              <Link to={c.href} className="catcard__head">
                <span className="catcard__ic"><Icon name={c.icon} /></span>
                <span className="catcard__name">{c.name}</span>
                <Icon name="chevron" className="catcard__chev" />
              </Link>
              {subs.length > 0 && (
                <div className="catcard__subs">
                  {subs.slice(0, 6).map((s) => (
                    <Link key={s.id} to={s.href} className="catcard__chip">{s.name}</Link>
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
