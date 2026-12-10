/**
 * Orígenes del front OMS que pueden mostrar la tienda dentro de un iframe
 * (editor visual del CMS). `CMS_EDITOR_ORIGINS`, separados por coma o espacio.
 * Vacía ⇒ sólo la propia tienda (`frame-ancestors 'self'`).
 */
function cmsEditorOrigins() {
  return (process.env.CMS_EDITOR_ORIGINS ?? '')
    .split(/[\s,]+/)
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean)
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  async rewrites() {
    // Igual que el proxy de Vite: /api/web-bff/* -> BFF local (evita CORS en dev).
    const target = process.env.BFF_PROXY_TARGET ?? 'http://localhost:3080'
    return [{ source: '/api/web-bff/:path*', destination: `${target}/api/web-bff/:path*` }]
  },
  async headers() {
    const ancestors = ["'self'", ...cmsEditorOrigins()].join(' ')
    return [
      {
        source: '/:path*',
        headers: [{ key: 'Content-Security-Policy', value: `frame-ancestors ${ancestors}` }],
      },
    ]
  },
}

export default nextConfig
