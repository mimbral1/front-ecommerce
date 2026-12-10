import type { BlockType } from '../blocks'
import type { BlockComponent } from './CmsBlocks'
import PageHeroSection from './blocks/PageHero'
import HeroCarouselSection from './blocks/HeroCarousel'
import LinkCardsSection from './blocks/LinkCards'
import FeatureListSection from './blocks/FeatureList'
import StatsSection from './blocks/Stats'
import PromoTilesSection from './blocks/PromoTiles'
import CtaBandSection from './blocks/CtaBand'
import RichTextSection from './blocks/RichTextSection'
import FaqSection from './blocks/Faq'
import JobListSection from './blocks/JobList'
import BrandStripSection from './blocks/BrandStrip'
import CategoryGridSection from './blocks/CategoryGrid'
import ProductShelfSection from './blocks/ProductShelf'
import BannerStripSection from './blocks/BannerStrip'
import LegalDocSection from './blocks/LegalDoc'
import CreditRequestSection from './blocks/CreditRequest'
import GiftCardSection from './blocks/GiftCard'
import InStoreSection from './blocks/InStore'
import B2BDashboardSection from './blocks/B2BDashboardSection'
import B2BAccountSection from './blocks/B2BAccount'

/**
 * Componente de la tienda para cada tipo de bloque del CMS (contenido de las
 * páginas). Los bloques del encabezado y del pie se suman aparte.
 */
export const BLOCK_COMPONENTS: { [K in BlockType]?: BlockComponent<K> } = {
  'page-hero': PageHeroSection,
  'hero-carousel': HeroCarouselSection,
  'link-cards': LinkCardsSection,
  'feature-list': FeatureListSection,
  stats: StatsSection,
  'promo-tiles': PromoTilesSection,
  'cta-band': CtaBandSection,
  'rich-text': RichTextSection,
  faq: FaqSection,
  'job-list': JobListSection,
  'brand-strip': BrandStripSection,
  'category-grid': CategoryGridSection,
  'product-shelf': ProductShelfSection,
  'banner-strip': BannerStripSection,
  'legal-doc': LegalDocSection,
  'credit-request': CreditRequestSection,
  'gift-card': GiftCardSection,
  'in-store': InStoreSection,
  'b2b-dashboard': B2BDashboardSection,
  'b2b-account': B2BAccountSection,
}
