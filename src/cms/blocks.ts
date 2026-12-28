/**
 * Catálogo de bloques de la tienda (contrato con el CMS).
 *
 * Cada sección de una página del CMS (`PageSection`) tiene `type` = uno de los
 * tipos de abajo y `data` = sus campos. El MISMO contrato lo usa el editor de
 * páginas del front OMS (features/cms/.../bloques-tienda.ts): si se agrega o
 * cambia un bloque aquí, hay que reflejarlo allá.
 *
 * Reglas:
 *  - Todo texto visible es editable. Los íconos son nombres de `IconName`.
 *  - `href` es una ruta interna ("/ofertas"), un ancla ("/ayuda#pagos"), un
 *    mailto:/tel:/https:, o `categoria:<icono>` (se resuelve con el árbol real
 *    de categorías, como hacía `rootHrefByIcon`).
 *  - `visibility` (opcional, en cualquier bloque o ítem) limita a modo
 *    Personas/Empresas y/o a invitado/cliente con sesión.
 */

export type BlockMode = 'b2c' | 'b2b'
export type BlockSession = 'guest' | 'customer'

export interface Visibility {
  mode?: BlockMode
  session?: BlockSession
}

export interface Visible {
  visibility?: Visibility
}

export interface ActionLink extends Visible {
  label: string
  href: string
  /** primary = botón verde; ghost = secundario; link = enlace de texto */
  style?: 'primary' | 'ghost' | 'link'
  icon?: string
}

export interface IconItem extends Visible {
  icon?: string
  title: string
  text?: string
}

export interface LinkCardItem extends IconItem {
  /** Vacío = tarjeta sin enlace (botón), como «Escáner» en «En tienda». */
  href: string
  ctaLabel?: string
  anchorId?: string
  /** Tarjeta grande (accesos de «En tienda»). */
  big?: boolean
}

// ---------------------------------------------------------------- bloques

export interface PageHeroBlock {
  /** default = cabecera azul con migas; b2b = cabecera grande de Empresas */
  variant?: 'default' | 'b2b'
  eyebrow?: string
  title: string
  subtitle?: string
  /** Texto de la miga de pan (por defecto, el título). */
  crumb?: string
  actions?: ActionLink[]
  note?: { icon?: string; text: string } & Visible
  /** Ícono grande decorativo (variante b2b). */
  artIcon?: string
}

export interface HeroCarouselBlock {
  /** Posición de banners del CMS que alimenta el carrusel. */
  placement?: string
  /** Diapositivas de respaldo cuando no hay banners publicados. */
  fallbackSlides?: Array<{
    eyebrow?: string
    title: string
    ctaLabel: string
    href: string
    background?: string
  } & Visible>
}

export interface LinkCardsBlock {
  /** En la variante `chip` no se dibuja: es el nombre accesible (aria-label). */
  title?: string
  subtitle?: string
  variant: 'quickstart' | 'project' | 'tool' | 'service' | 'chip' | 'quick'
  items: LinkCardItem[]
}

export interface FeatureListBlock {
  title?: string
  subtitle?: string
  /** perks = beneficios B2B; values = tarjetas de valores; features = grilla con
   *  borde; compact = lista lateral; steps = pasos numerados; services = íconos
   *  pequeños en fila. */
  variant: 'perks' | 'values' | 'features' | 'compact' | 'steps' | 'services'
  items: IconItem[]
  /** Nombre accesible cuando el bloque no lleva título visible (pasos de Empresas). */
  ariaLabel?: string
}

export interface StatsBlock {
  items: Array<{ value: string; label: string }>
}

export interface PromoTilesBlock {
  title?: string
  variant: 'banner' | 'inspo'
  items: Array<{
    tag?: string
    title: string
    linkLabel: string
    href: string
    /** Color o degradado CSS de fondo. */
    background?: string
    imageUrl?: string
    /** Estilo predefinido del banner (tools | b2b). */
    tone?: string
  } & Visible>
}

export interface CtaBandBlock {
  title: string
  text?: string
  actions: ActionLink[]
}

export interface RichTextBlock {
  title?: string
  anchorId?: string
  /** Párrafos separados por línea en blanco. Admite [texto](enlace) y **negrita**. */
  body: string
}

export interface FaqBlock {
  title?: string
  items: Array<{ id: string; question: string; answer: string }>
  /** Tarjeta de contacto al costado (Centro de ayuda). */
  contact?: {
    title: string
    lines: Array<{ icon?: string; text: string }>
    actions: ActionLink[]
  }
}

export interface JobListBlock {
  title: string
  items: Array<{ title: string; area: string; place: string }>
  action: ActionLink
  note?: string
}

export interface BrandStripBlock {
  label: string
  more?: ActionLink
  items: Array<{ name: string; category: string; color: string; href: string; logoUrl?: string }>
}

export interface CategoryGridBlock {
  title: string
  subtitle?: string
  /** Máximo de categorías (vacío = todas las raíces). */
  limit?: number
}

export interface ProductShelfBlock {
  /** Con `layout: 'grid'` no se dibuja (la cabecera de la página hace de título).
   *  Con `source: 'cms'` es el título de las vitrinas que no traen uno. */
  title: string
  more?: ActionLink
  /** offers = con descuento; featured = destacados; best-sellers = más
   *  vendidos; cms = vitrinas armadas en el CMS (home); manual = los de `skus`;
   *  collection = los de una colección del CMS. */
  source: 'offers' | 'featured' | 'best-sellers' | 'cms' | 'manual' | 'collection'
  /** Productos de la vitrina, en este orden (máximo 20). Con `manual` los elige
   *  quien edita; con `collection` los pone el CMS al publicar (o el OMS en el
   *  borrador que manda al editor). */
  skus?: string[]
  /** Con `collection`: id del componente PRODUCT_COLLECTION de cms-service. La
   *  tienda no lo resuelve: usa `skus`. */
  collectionId?: string
  layout?: 'row' | 'grid'
  /** Con `manual` no se usa: se muestran todos los elegidos. */
  limit?: number
  /** Muestra «N productos en oferta» sobre la grilla. */
  showCount?: boolean
  countLabel?: string
  emptyText?: string
  emptyAction?: ActionLink
  /** Nota al pie (p. ej. precios referenciales para invitados). `{fuente}` se
   *  reemplaza por «en línea» o «referenciales» según de dónde vengan los precios. */
  footnote?: { text: string } & Visible
  /** Respaldo de la portada: sólo se muestra si marketing NO armó vitrinas en
   *  el CMS (las vitrinas `source: 'cms'` mandan sobre estas filas). */
  fallbackForCms?: boolean
}

/** «Banner con imagen». Sin `title` de primer nivel: el BFF lo tomaría por el
 *  hero de la portada. */
export interface ImageBannerBlock {
  /** Alto: large = 2000×604; small = 2000×400 (en el teléfono, 800×600 y 800×400). */
  size: 'large' | 'small'
  /** standard = imagen completa, con el texto (si hay) encima; floating = texto
   *  en una tarjeta sobre la imagen; fixed = texto en una columna al lado. */
  layout: 'standard' | 'floating' | 'fixed'
  /** Más de una = carrusel. */
  slides: Array<{
    imageUrl: string
    /** Imagen para el teléfono (hasta 540 px de ancho). */
    mobileImageUrl?: string
    alt: string
    href: string
    eyebrow?: string
    title?: string
    text?: string
    ctaLabel?: string
  } & Visible>
}

/** «Producto destacado»: un producto en grande. */
export interface ProductHighlightBlock {
  title?: string
  /** Un solo SKU. */
  skus: string[]
  /** Texto del botón que lleva a la ficha (por defecto, «Ver producto»). */
  ctaLabel?: string
}

export interface BannerStripBlock {
  /** Banners del CMS que no son del carrusel principal. */
  placementExcludes?: string
}

export interface LegalDocBlock {
  navTitle: string
  /** Los documentos del menú lateral (cada uno es su propia página). */
  nav: Array<{ label: string; href: string }>
  updatedLabel?: string
  sections: Array<{ heading: string; body: string }>
}

/** Bloques-«widget»: layout fijo de la tienda, textos editables. */
export interface CreditRequestBlock {
  benefitsTitle: string
  benefits: IconItem[]
  formTitle: string
  consentText: string
  submitLabel: string
  success: { title: string; text: string; action: ActionLink }
}

export interface GiftCardBlock {
  amounts: number[]
  benefits: IconItem[]
  formTitle: string
  legal: string
}

export interface InStoreBlock {
  services: IconItem[]
  servicesTitle: string
  /** Accesos rápidos bajo la cabecera de la tienda (entre la tienda elegida y
   *  los servicios). `big` = tarjeta grande; `href` vacío = botón sin enlace. */
  quick?: LinkCardItem[]
}

export interface B2BAccountBlock {
  title?: string
}

export interface PatioBannerBlock {
  eyebrow: string
  title: string
  text: string
  action: ActionLink
}

// ------------------------------------------------- encabezado y pie (/_sitio)

export interface TopBarBlock {
  /** `alignEnd`: este enlace (y los que siguen) van a la derecha de la barra. */
  links: Array<{ icon: string; label: string; href: string; alignEnd?: boolean }>
}

export interface AssistBarBlock {
  label: string
  items: Array<{ icon: string; label: string; href: string } & Visible>
}

export interface CatNavBlock {
  /** Texto del primer enlace (a la portada); sin él, no se muestra. */
  homeLabel?: string
  /** Cuántas categorías raíz se muestran en la barra. */
  rootsLimit: number
  extraLinks: Array<{ label: string; href: string; tone?: 'hot' | 'b2b' }>
}

export interface ModeBannerBlock {
  /** Admite **negrita**. */
  text: string
}

export interface FooterServiceStripBlock {
  items: Array<{ icon: string; title: string; text: string; href: string }>
}

export interface FooterNewsletterBlock {
  title: string
  text: string
  buttonLabel: string
  successText: string
}

export interface FooterColumnsBlock {
  columns: Array<{ title: string; links: Array<{ label: string; href: string }> }>
}

export interface FooterBrandBlock {
  tagline: string
  social: Array<{ icon: string; label: string; href: string }>
  paymentsLabel?: string
  payments: string[]
}

export interface FooterLegalBlock {
  links: Array<{ label: string; href: string }>
  /** {year} se reemplaza por el año actual. */
  copyright: string
}

export interface BlockDataByType {
  'page-hero': PageHeroBlock
  'hero-carousel': HeroCarouselBlock
  'link-cards': LinkCardsBlock
  'feature-list': FeatureListBlock
  stats: StatsBlock
  'promo-tiles': PromoTilesBlock
  'cta-band': CtaBandBlock
  'rich-text': RichTextBlock
  faq: FaqBlock
  'job-list': JobListBlock
  'brand-strip': BrandStripBlock
  'category-grid': CategoryGridBlock
  'product-shelf': ProductShelfBlock
  'banner-strip': BannerStripBlock
  'image-banner': ImageBannerBlock
  'product-highlight': ProductHighlightBlock
  'legal-doc': LegalDocBlock
  'credit-request': CreditRequestBlock
  'gift-card': GiftCardBlock
  'in-store': InStoreBlock
  'b2b-dashboard': Record<string, never>
  'b2b-account': B2BAccountBlock
  'patio-banner': PatioBannerBlock
  'top-bar': TopBarBlock
  'assist-bar': AssistBarBlock
  'cat-nav': CatNavBlock
  'mode-banner': ModeBannerBlock
  'footer-service-strip': FooterServiceStripBlock
  'footer-newsletter': FooterNewsletterBlock
  'footer-columns': FooterColumnsBlock
  'footer-brand': FooterBrandBlock
  'footer-legal': FooterLegalBlock
}

export type BlockType = keyof BlockDataByType

export type Zone = 'HEADER' | 'MAIN' | 'SIDEBAR' | 'FOOTER'

/** Sección tal como la entrega el CMS (vía BFF). */
export interface CmsSection<T extends BlockType = BlockType> {
  id?: string
  type: T
  zone?: Zone
  position?: number
  data: BlockDataByType[T] & Visible
}

/** Página publicada del CMS (vía BFF `GET /content/storefront`). */
export interface StorefrontPage {
  slug: string
  title: string
  pageType?: string
  publishedVersionId?: string
  sections: CmsSection[]
}

export const BLOCK_TYPES = [
  'page-hero', 'hero-carousel', 'link-cards', 'feature-list', 'stats', 'promo-tiles',
  'cta-band', 'rich-text', 'faq', 'job-list', 'brand-strip', 'category-grid',
  'product-shelf', 'banner-strip', 'image-banner', 'product-highlight', 'legal-doc', 'credit-request', 'gift-card',
  'in-store', 'b2b-dashboard', 'b2b-account', 'patio-banner',
  'top-bar', 'assist-bar', 'cat-nav', 'mode-banner', 'footer-service-strip',
  'footer-newsletter', 'footer-columns', 'footer-brand', 'footer-legal',
] as const satisfies readonly BlockType[]
