import type { Metadata } from 'next'
import '../src/index.css'
import Providers from './providers'

/**
 * Layout raiz del cascarón Next (F1 del plan de migración).
 * En F1 la app completa se monta client-side (ver app/[[...app]]/page.tsx);
 * en F2 las páginas SEO (home/PLP/PDP) pasan a server components con
 * generateMetadata desde el bloque `seo` del BFF.
 */
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.mimbral.cl'),
  title: { default: 'Mimbral — Ferretería y Construcción', template: '%s | Mimbral' },
  description: 'Materiales de construcción, herramientas y más. Despacho a todo Chile o retiro en tienda.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        {/* Roboto: la letra de mimbral.cl, usada en la columna de precio de la ficha. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap" />
      </head>
      <body><Providers>{children}</Providers></body>
    </html>
  )
}
