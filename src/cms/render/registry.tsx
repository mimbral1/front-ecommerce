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
import ImageBannerSection from './blocks/ImageBanner'
import ProductHighlightSection from './blocks/ProductHighlight'
import LegalDocSection from './blocks/LegalDoc'
import CreditRequestSection from './blocks/CreditRequest'
import GiftCardSection from './blocks/GiftCard'
import InStoreSection from './blocks/InStore'
import B2BDashboardSection from './blocks/B2BDashboardSection'
import B2BAccountSection from './blocks/B2BAccount'
import PatioConstructorBanner from '@/components/PatioConstructorBanner'
import FooterServiceStrip from '@/components/footer/FooterServiceStrip'
import FooterNewsletter from '@/components/footer/FooterNewsletter'
import FooterLinksGrid from '@/components/footer/FooterLinksGrid'
import FooterBrandBar from '@/components/footer/FooterBrandBar'
import FooterLegalBar from '@/components/footer/FooterLegalBar'

/**
 * Componente de la tienda para cada tipo de bloque del CMS. Los bloques del
 * encabezado (`top-bar`, `assist-bar`, `cat-nav`, `mode-banner`) no están
 * aquí: los dibuja `Header`/`Layout`, entrelazados con lo dinámico (árbol de
 * categorías, sesión, buscador, menú móvil).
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
  'image-banner': ImageBannerSection,
  'product-highlight': ProductHighlightSection,
  'legal-doc': LegalDocSection,
  'credit-request': CreditRequestSection,
  'gift-card': GiftCardSection,
  'in-store': InStoreSection,
  'b2b-dashboard': B2BDashboardSection,
  'b2b-account': B2BAccountSection,
  'patio-banner': PatioConstructorBanner,
  'footer-service-strip': FooterServiceStrip,
  'footer-newsletter': FooterNewsletter,
  'footer-columns': FooterLinksGrid,
  'footer-brand': FooterBrandBar,
  'footer-legal': FooterLegalBar,
}
