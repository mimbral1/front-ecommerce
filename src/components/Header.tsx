import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from '@/nav'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import { useApp } from '@/context/AppContext'
import { useCart } from '@/context/CartContext'
import { useWishlist } from '@/context/WishlistContext'
import SearchBar from './SearchBar'
import DeliveryPicker from './DeliveryPicker'
import PriceViewToggle from './PriceViewToggle'
import Icon, { type IconName } from './Icon'

/** Enlaces por grupo en el mega-menú antes del «Ver todo». */
const MEGA_LINKS_PER_GROUP = 8

export default function Header() {
  const { mode, customer, logout } = useApp()
  const { count } = useCart()
  // Categorías del catálogo (sólo activas, vía BFF); lista local si no hay BFF.
  const { roots } = useCategoryTree()
  const wishlist = useWishlist()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const isProduct = /^\/producto\//.test(pathname)
  const [menuOpen, setMenuOpen] = useState(false)
  const [mega, setMega] = useState(false)
  const [megaCat, setMegaCat] = useState('')
  // Drill-down mobile: categoría seleccionada y subcategoría seleccionada
  const [mobCat, setMobCat] = useState<string | null>(null)
  const [mobSub, setMobSub] = useState<number | null>(null)

  const closeMenu = () => { setMenuOpen(false); setMobCat(null); setMobSub(null) }
  const closeMega = () => setMega(false)
  const goBack = () => { if (window.history.length > 1) navigate(-1); else navigate('/') }

  // El mega-menú se abre y cierra con clic en «Categorías» (no al pasar el
  // mouse). También se cierra con Escape, con un clic fuera de él (incluido el
  // velo oscuro sobre la página) y al elegir un enlace.
  const megaRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!mega) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMega(false) }
    const onDown = (e: PointerEvent) => {
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) setMega(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [mega])

  const activeCat = roots.find((c) => c.id === megaCat) ?? roots[0]
  const assistanceItems: { icon: IconName; text: string; to: string }[] = mode === 'b2b'
    ? [
      { icon: 'doc', text: 'Cotización formal', to: '/cotizacion' },
      { icon: 'list', text: 'Recomprar listas', to: '/listas' },
      { icon: 'wallet', text: customer ? 'Ver crédito empresa' : 'Activar precios empresa', to: customer ? '/empresas/credito' : '/ingresar' },
    ]
    : [
      { icon: 'truck', text: 'Despacho y retiro', to: '/tiendas' },
      { icon: 'return', text: 'Cambios fáciles', to: '/ayuda' },
      { icon: 'heart', text: 'Favoritos y recompra', to: customer ? '/favoritos' : '/ingresar' },
    ]
  const mobCategory = roots.find((c) => c.id === mobCat)
  const mobSubcats = mobCategory?.children ?? []

  return (
    <header className={`header ${isProduct ? 'header--product' : ''}`}>
      {isProduct && (
        <div className="pheader">
          <button className="pheader__back" onClick={goBack} aria-label="Volver">
            <Icon name="chevron" className="ic--flip" />
          </button>
          <Link to="/" className="pheader__logo" aria-label="Mimbral inicio">
            <span className="pheader__mark" aria-hidden>
              <svg viewBox="0 0 44 40" width="100%" height="100%"><path d="M7 31 16 9h6L13 31z" fill="#fff" /><path d="M19 31 28 9h6l-9 22z" fill="#fff" /><path d="M31 31 37 16v15z" fill="#b82222" /></svg>
            </span>
            <span className="pheader__name">Mimbral</span>
          </Link>
          <div className="pheader__actions">
            <Link to="/buscar" aria-label="Buscar"><Icon name="search" /></Link>
            <Link to="/seguimiento" aria-label="Notificaciones" className="pheader__bell"><Icon name="bell" /></Link>
            <Link to="/carro" className="pheader__cart" aria-label="Carro">
              <Icon name="cart" />
              {count > 0 && <span className="pheader__badge">{count > 99 ? '99+' : count}</span>}
            </Link>
          </div>
        </div>
      )}
      <div className="header__top">
        <div className="header__top-inner">
          <Link to="/tiendas"><Icon name="clock" /> Horarios y Tiendas</Link>
          <Link to="/empresas"><Icon name="headset" /> Venta empresas</Link>
          <Link to="/seguimiento"><Icon name="truck" /> Sigue tu pedido</Link>
          <Link to="/ayuda" className="header__top-help"><Icon name="phone" /> 600 600 0000</Link>
          <DeliveryPicker variant="top" />
        </div>
      </div>

      <DeliveryPicker variant="bar" />

      <div className="header__main">
        <button className="header__burger" aria-label="Abrir menú" onClick={() => setMenuOpen(true)}>
          <Icon name="menu" />
        </button>

        <Link to="/" className="brand" aria-label="Mimbral inicio">
          <img src="/brand/logo-mimbral.svg" alt="Mimbral MTS" className="brand__logo" width={300} height={72} />
        </Link>

        {/* Categorías junto al logo (antes en la barra azul): se abre y cierra con clic. */}
        <div className="hcat" ref={megaRef}>
          <button className="hcat__btn" aria-expanded={mega} aria-haspopup="true" onClick={() => setMega((v) => !v)}>
            <Icon name="menu" /> <span>Categorías</span>
          </button>
          {mega && (
            <div className="mega" role="menu" aria-label="Categorías">
              <div className="mega__side">
              <p className="mega__side-title">Categorías</p>
              <ul className="mega__rail">
                {roots.map((c) => (
                  <li
                    key={c.id}
                    className={`mega__rail-item ${activeCat?.id === c.id ? 'is-active' : ''}`}
                    onMouseEnter={() => setMegaCat(c.id)}
                  >
                    <Link to={c.href} onClick={closeMega}>
                      <Icon name={c.icon} /> <span>{c.name}</span>
                      <Icon name="chevron" className="mega__rail-chev" />
                    </Link>
                  </li>
                ))}
              </ul>
              </div>
              {activeCat && (
              <div className="mega__panel">
                <Link to={activeCat.href} className="mega__panel-head" onClick={closeMega}>
                  {activeCat.name} <span>Ver todo →</span>
                </Link>
                <div className="mega__cols">
                  {activeCat.children.map((sub) => (
                    <div className="mega__group" key={sub.id}>
                      <Link to={sub.href} className="mega__group-title" onClick={closeMega}>
                        {sub.name} <Icon name="chevron" className="mega__group-chev" />
                      </Link>
                      <ul>
                        {sub.children.slice(0, MEGA_LINKS_PER_GROUP).map((ch) => (
                          <li key={ch.id}>
                            <Link to={ch.href} onClick={closeMega}>{ch.name}</Link>
                          </li>
                        ))}
                        <li>
                          <Link to={sub.href} className="mega__group-all" onClick={closeMega}>Ver todo</Link>
                        </li>
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
              )}
            </div>
          )}
        </div>

        <SearchBar />

        <div className="header__actions">
          {customer ? (
            <div className="account">
              {mode === 'b2b' && <span className="account__badge">Empresa</span>}
              <Link to="/cuenta" className="account__hi">Hola, <strong>{customer.name.split(' ')[0]}</strong></Link>
              <button className="account__logout" onClick={logout}>Salir</button>
            </div>
          ) : (
            <Link to="/ingresar" className="header__icon-link">
              <Icon name="user" />
              <span className="header__icon-label">Ingresar</span>
            </Link>
          )}
          <Link to="/favoritos" className="header__icon-link header__fav">
            <Icon name="heart" />
            <span className="header__icon-label">Favoritos</span>
            {wishlist.count > 0 && <span className="header__badge">{wishlist.count}</span>}
          </Link>
          <Link to="/carro" className="header__cart">
            <Icon name="cart" />
            <span className="header__icon-label">{mode === 'b2b' ? 'Mi orden' : 'Carro'}</span>
            {count > 0 && <span className="header__badge header__badge--cart">{count}</span>}
          </Link>
        </div>
      </div>

      {/* En la ficha queda sólo el encabezado con el buscador: sin accesos rápidos ni barra de categorías. */}
      {!isProduct && (
      <div className="assistbar" aria-label="Accesos rápidos de compra">
        <div className="assistbar__inner">
          <span className="assistbar__mode">{mode === 'b2b' ? 'Modo empresa' : 'Compra hogar'}</span>
          {assistanceItems.map((item) => (
            <Link key={item.text} to={item.to} className="assistbar__item">
              <Icon name={item.icon} /> {item.text}
            </Link>
          ))}
          {mode === 'b2b' && <PriceViewToggle className="assistbar__pv" />}
        </div>
      </div>
      )}

      {!isProduct && (
      <nav className="catnav" aria-label="Categorías">
        <ul>
          <li><NavLink to="/" end onClick={closeMenu}>Inicio</NavLink></li>
          {roots.slice(0, 5).map((c) => (
            <li key={c.id}><NavLink to={c.href} onClick={closeMenu}>{c.name}</NavLink></li>
          ))}
          <li><NavLink to="/ofertas" className="catnav__hot" onClick={closeMenu}>Ofertas</NavLink></li>
          <li><NavLink to="/inspiracion" onClick={closeMenu}>Inspiración</NavLink></li>
          <li className="catnav__b2b"><NavLink to="/empresas" onClick={closeMenu}>Empresas</NavLink></li>
        </ul>
      </nav>
      )}

      {menuOpen && (
        <div className="mobnav-overlay" onClick={closeMenu}>
          <div className="mobnav" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Menú">
            {/* Nivel 0: categorías */}
            {mobCat === null && (
              <>
                <div className="mobnav__head">
                  <span className="mobnav__title">Categorías</span>
                  <button className="drawer__close" onClick={closeMenu} aria-label="Cerrar"><Icon name="close" /></button>
                </div>
                <div className="mobnav__list">
                  {roots.map((c) => (
                    <button key={c.id} className="mobnav__item" onClick={() => { setMobCat(c.id); setMobSub(null) }}>
                      <span className="mobnav__icon"><Icon name={c.icon} /></span>
                      <span>{c.name}</span>
                      <Icon name="chevron" className="mobnav__chev" />
                    </button>
                  ))}
                </div>
                <div className="mobnav__foot">
                  <Link to="/ofertas" onClick={closeMenu} className="mobnav__link">Ofertas</Link>
                  <Link to="/empresas" onClick={closeMenu} className="mobnav__link">Venta empresas</Link>
                  <Link to="/tiendas" onClick={closeMenu} className="mobnav__link">Tiendas</Link>
                </div>
              </>
            )}

            {/* Nivel 1: subcategorías */}
            {mobCat !== null && mobSub === null && mobCategory && (
              <>
                <div className="mobnav__head">
                  <button className="mobnav__back" onClick={() => setMobCat(null)} aria-label="Volver"><Icon name="chevron" className="mobnav__back-ic" /></button>
                  <span className="mobnav__title">{mobCategory.name}</span>
                  <button className="drawer__close" onClick={closeMenu} aria-label="Cerrar"><Icon name="close" /></button>
                </div>
                <div className="mobnav__list">
                  <Link to={mobCategory.href} className="mobnav__item mobnav__item--all" onClick={closeMenu}>
                    Ver todo en {mobCategory.name}
                  </Link>
                  {mobSubcats.map((sub, i) => (
                    <button key={sub.name} className="mobnav__item" onClick={() => setMobSub(i)}>
                      <span>{sub.name}</span>
                      <Icon name="chevron" className="mobnav__chev" />
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Nivel 2: sub-subcategorías */}
            {mobCat !== null && mobSub !== null && mobCategory && mobSubcats[mobSub] && (
              <>
                <div className="mobnav__head">
                  <button className="mobnav__back" onClick={() => setMobSub(null)} aria-label="Volver"><Icon name="chevron" className="mobnav__back-ic" /></button>
                  <span className="mobnav__title">{mobSubcats[mobSub].name}</span>
                  <button className="drawer__close" onClick={closeMenu} aria-label="Cerrar"><Icon name="close" /></button>
                </div>
                <div className="mobnav__list">
                  <Link to={mobSubcats[mobSub].href} className="mobnav__item mobnav__item--all" onClick={closeMenu}>
                    Ver todo en {mobSubcats[mobSub].name}
                  </Link>
                  {mobSubcats[mobSub].children.map((ch) => (
                    <Link key={ch.id} to={ch.href} className="mobnav__item mobnav__item--leaf" onClick={closeMenu}>
                      {ch.name}
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
