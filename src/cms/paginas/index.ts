/**
 * Copia incluida de las páginas de contenido de la tienda (última red de
 * seguridad de `storefront.server.ts`: se usa sólo si el BFF nunca respondió).
 *
 * Es el MISMO contenido con que se carga el CMS: un JSON por página para que
 * el script de carga (Node) los lea tal cual. Al cambiar un texto aquí, hay
 * que volver a cargarlo en el CMS (y viceversa).
 */
import type { StorefrontPage } from '../blocks'
import inicio from './inicio.json'
import ofertas from './ofertas.json'
import inspiracion from './inspiracion.json'
import servicios from './servicios.json'
import nosotros from './nosotros.json'
import empresas from './empresas.json'
import empresasCredito from './empresas-credito.json'
import enTienda from './en-tienda.json'
import giftCards from './gift-cards.json'
import ayuda from './ayuda.json'
import trabajaConNosotros from './trabaja-con-nosotros.json'
import legalTerminos from './legal-terminos.json'
import legalPrivacidad from './legal-privacidad.json'
import legalDespacho from './legal-despacho.json'
import legalDevoluciones from './legal-devoluciones.json'
import sitio from './sitio.json'

/** Slug de la página del CMS con el encabezado y el pie del sitio. */
export const SITE_PATH = '/_sitio'

// El JSON se tipa como `string` en `type`/`zone`; el contrato lo fijan los
// propios archivos (y el editor del CMS), por eso se afirma el tipo aquí.
const asPage = (json: unknown): StorefrontPage => json as StorefrontPage

const ALL: StorefrontPage[] = [
  inicio, ofertas, inspiracion, servicios, nosotros, empresas, empresasCredito,
  enTienda, giftCards, ayuda, trabajaConNosotros,
  legalTerminos, legalPrivacidad, legalDespacho, legalDevoluciones,
  sitio,
].map(asPage)

/** Páginas incluidas, por slug ("/", "/servicios", "/legal/terminos", "/_sitio"). */
export const BUNDLED_PAGES: Record<string, StorefrontPage> = Object.fromEntries(
  ALL.map((p) => [p.slug, p]),
)
