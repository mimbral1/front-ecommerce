import CmsBlocks from '@/cms/render/CmsBlocks'
import { useSiteSettings } from '@/cms/render/SiteSettingsContext'

/**
 * Footer retail: franja de servicio, newsletter, columnas, marca y legal.
 * Textos, enlaces y orden vienen de los bloques `footer-*` de la página
 * `/_sitio` del CMS (zona FOOTER).
 */
export default function Footer() {
  const site = useSiteSettings()
  const sections = site.sections.filter((s) => s.type.startsWith('footer-'))
  return (
    <footer className="ft">
      <CmsBlocks sections={sections} zone="FOOTER" />
    </footer>
  )
}
