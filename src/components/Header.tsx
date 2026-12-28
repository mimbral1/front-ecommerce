import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from '@/nav'
import { useCategoryTree } from '@/context/CategoryTreeContext'
import { useBffNavigation } from '@/hooks/useBffNavigation'
import { useApp } from '@/context/AppContext'
import { useCart } from '@/context/CartContext'
import { useWishlist } from '@/context/WishlistContext'
import SearchBar from './SearchBar'
import DeliveryPicker from './DeliveryPicker'
import PriceViewToggle from './PriceViewToggle'
import Icon from './Icon'
import { useSiteSection } from '@/cms/render/SiteSettingsContext'
import { useCmsEditor, useSectionMark } from '@/cms/editor/context'
import { EDITOR_UI_ATTR } from '@/cms/editor/protocol'
import { useVisibility } from '@/cms/render/useVisibility'
import { CmsLink, iconName } from '@/cms/render/CmsLink'
import { resolveHref } from '@/cms/render/href'

/** Enlaces por grupo en el mega-menú antes del «Ver todo». */
const MEGA_LINKS_PER_GROUP = 8

/** Enlace del menú; un ítem que sólo agrupa (sin dirección) va como texto. */
function MenuLink({ to, className, onClick, children }: { to: string; className?: string; onClick: () => void; children: ReactNode }) {
  return to ? <Link to={to} className={className} onClick={onClick}>{children}</Link> : <span className={className}>{children}</span>
}

/** Desde este ancho hacia abajo la tienda usa el menú del teléfono (igual que el CSS). */
const PHONE_MENU_QUERY = '(max-width: 880px)'

/**
 * Menú abierto a pedido del editor del CMS (`menu` con `open`): el mega-menú en
 * escritorio o el del teléfono, según el ancho. Fuera del editor, ninguno.
 */
function useMenuPreview(): 'mega' | 'phone' | null {
  const { menu } = useCmsEditor()
  const open = Boolean(menu?.open)
  const [phone, setPhone] = useState(false)
  useEffect(() => {
    if (!open) return
    const mq = window.matchMedia(PHONE_MENU_QUERY)
    const update = () => setPhone(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [open])
  return open ? (phone ? 'phone' : 'mega') : null
}

export default function Header() {
  const { mode, customer, logout } = useApp()
  const { count } = useCart()
  // Categorías del catálogo (sólo activas, vía BFF); lista local si no hay BFF.
  const { roots } = useCategoryTree()
  // Las que muestra el menú: orden, nombres y subsecciones del CMS si las hay.
  const navRoots = useBffNavigation()
  const wishlist = useWishlist()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const isProduct = /^\/producto\//.test(pathname)
  const [menuOpened, setMenuOpen] = useState(false)
  const [megaOpened, setMega] = useState(false)
  const preview = useMenuPreview()
  const mega = megaOpened || preview === 'mega'
  const menuOpen = menuOpened || preview === 'phone'
  // En el editor los clics no navegan; los que recorren los niveles del menú sí
  // funcionan, para poder revisarlo entero.
  const drill = preview === 'phone' ? { [EDITOR_UI_ATTR]: '' } : {}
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
    if (!megaOpened) return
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
  }, [megaOpened])

  const activeCat = navRoots.find((c) => c.id === megaCat) ?? navRoots[0]
  // Textos y enlaces del encabezado: bloques de la página /_sitio del CMS.
  const topBarSection = useSiteSection('top-bar')
  const assistSection = useSiteSection('assist-bar')
  const catNavSection = useSiteSection('cat-nav')
  const topBar = topBarSection?.data
  const assist = assistSection?.data
  const catNav = catNavSection?.data
  // Marcas del editor visual del CMS (sólo en modo editor).
  const topBarMark = useSectionMark(topBarSection?.id)
  const assistMark = useSectionMark(assistSection?.id)
  const catNavMark = useSectionMark(catNavSection?.id)
  const { items: visibleItems } = useVisibility()
  const assistanceItems = visibleItems(assist?.items)
  const mobCategory = navRoots.find((c) => c.id === mobCat)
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
      <div className="header__top" {...topBarMark}>
        <div className="header__top-inner">
          {topBar?.links.map((l) => (
            <CmsLink key={`${l.label}-${l.href}`} href={l.href} className={l.alignEnd ? 'header__top-help' : undefined}>
              <Icon name={iconName(l.icon)} /> {l.label}
            </CmsLink>
          ))}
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
                {navRoots.map((c) => (
                  <li
                    key={c.id}
                    className={`mega__rail-item ${activeCat?.id === c.id ? 'is-active' : ''}`}
                    onMouseEnter={() => setMegaCat(c.id)}
                  >
                    <MenuLink to={c.href} className="mega__rail-link" onClick={closeMega}>
                      <Icon name={c.icon} /> <span>{c.name}</span>
                      {(!c.custom || c.children.length > 0) && <Icon name="chevron" className="mega__rail-chev" />}
                    </MenuLink>
                  </li>
                ))}
              </ul>
              </div>
              {activeCat && (
              <div className="mega__panel">
                <MenuLink to={activeCat.href} className="mega__panel-head" onClick={closeMega}>
                  {activeCat.name} {activeCat.href && <span>{activeCat.custom ? 'Ir →' : 'Ver todo →'}</span>}
                </MenuLink>
                <div className="mega__cols">
                  {activeCat.children.map((sub) => (
                    <div className="mega__group" key={sub.id}>
                      <MenuLink to={sub.href} className="mega__group-title" onClick={closeMega}>
                        {sub.name} {sub.href && <Icon name="chevron" className="mega__group-chev" />}
                      </MenuLink>
                      <ul>
                        {sub.children.slice(0, MEGA_LINKS_PER_GROUP).map((ch) => (
                          <li key={ch.id}>
                            <MenuLink to={ch.href} onClick={closeMega}>{ch.name}</MenuLink>
                          </li>
                        ))}
                        {!sub.custom && (
                          <li>
                            <Link to={sub.href} className="mega__group-all" onClick={closeMega}>Ver todo</Link>
                          </li>
                        )}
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
      {!isProduct && (assist || mode === 'b2b') && (
      <div className="assistbar" aria-label="Accesos rápidos de compra" {...assistMark}>
        <div className="assistbar__inner">
          {assist && <span className="assistbar__mode">{assist.label}</span>}
          {assistanceItems.map((item) => (
            <CmsLink key={`${item.label}-${item.href}`} href={item.href} className="assistbar__item">
              <Icon name={iconName(item.icon)} /> {item.label}
            </CmsLink>
          ))}
          {mode === 'b2b' && <PriceViewToggle className="assistbar__pv" />}
        </div>
      </div>
      )}

      {!isProduct && catNav && (
      <nav className="catnav" aria-label="Categorías" {...catNavMark}>
        <ul>
          {catNav.homeLabel && <li><NavLink to="/" end onClick={closeMenu}>{catNav.homeLabel}</NavLink></li>}
          {navRoots.filter((c) => c.href).slice(0, catNav.rootsLimit).map((c) => (
            <li key={c.id}><NavLink to={c.href} onClick={closeMenu}>{c.name}</NavLink></li>
          ))}
          {catNav.extraLinks.map((l) => (
            <li key={`${l.label}-${l.href}`} className={l.tone === 'b2b' ? 'catnav__b2b' : undefined}>
              <NavLink to={resolveHref(l.href, roots)} className={l.tone === 'hot' ? 'catnav__hot' : undefined} onClick={closeMenu}>
                {l.label}
              </NavLink>
            </li>
          ))}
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
                  {navRoots.map((c) => c.custom && !c.children.length ? (
                    <Link key={c.id} to={c.href} className="mobnav__item" onClick={closeMenu}>
                      <span className="mobnav__icon"><Icon name={c.icon} /></span>
                      <span>{c.name}</span>
                    </Link>
                  ) : (
                    <button key={c.id} className="mobnav__item" onClick={() => { setMobCat(c.id); setMobSub(null) }} {...drill}>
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
                  <button className="mobnav__back" onClick={() => setMobCat(null)} aria-label="Volver" {...drill}><Icon name="chevron" className="mobnav__back-ic" /></button>
                  <span className="mobnav__title">{mobCategory.name}</span>
                  <button className="drawer__close" onClick={closeMenu} aria-label="Cerrar"><Icon name="close" /></button>
                </div>
                <div className="mobnav__list">
                  {mobCategory.href && (
                    <Link to={mobCategory.href} className="mobnav__item mobnav__item--all" onClick={closeMenu}>
                      {mobCategory.custom ? 'Ir a' : 'Ver todo en'} {mobCategory.name}
                    </Link>
                  )}
                  {mobSubcats.map((sub, i) => sub.custom && !sub.children.length ? (
                    <Link key={sub.id} to={sub.href} className="mobnav__item" onClick={closeMenu}>
                      <span>{sub.name}</span>
                    </Link>
                  ) : (
                    <button key={sub.id} className="mobnav__item" onClick={() => setMobSub(i)} {...drill}>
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
                  <button className="mobnav__back" onClick={() => setMobSub(null)} aria-label="Volver" {...drill}><Icon name="chevron" className="mobnav__back-ic" /></button>
                  <span className="mobnav__title">{mobSubcats[mobSub].name}</span>
                  <button className="drawer__close" onClick={closeMenu} aria-label="Cerrar"><Icon name="close" /></button>
                </div>
                <div className="mobnav__list">
                  {mobSubcats[mobSub].href && (
                    <Link to={mobSubcats[mobSub].href} className="mobnav__item mobnav__item--all" onClick={closeMenu}>
                      {mobSubcats[mobSub].custom ? 'Ir a' : 'Ver todo en'} {mobSubcats[mobSub].name}
                    </Link>
                  )}
                  {mobSubcats[mobSub].children.filter((ch) => ch.href).map((ch) => (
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
