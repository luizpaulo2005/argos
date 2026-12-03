import type { NextConfig } from 'next'

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3333'
// A API segue o host aberto no browser (ver lib/api.ts), então cada origem de
// NEXT_PUBLIC_ALLOWED_ORIGINS precisa da sua URL de API liberada no CSP
const apiUrls = [
  apiUrl,
  ...(process.env.NEXT_PUBLIC_ALLOWED_ORIGINS ?? '')
    .split(',')
    .filter(Boolean)
    .map((origin) => {
      const url = new URL(apiUrl)
      url.hostname = new URL(origin.trim()).hostname
      return url.origin
    }),
].join(' ')

const devScriptSrc =
  process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['better-auth'],
  allowedDevOrigins: ['localhost'],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*{/}?',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'Content-Security-Policy',
            value: `default-src 'self'; script-src 'self' 'unsafe-inline'${devScriptSrc}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ${apiUrls}`,
          },
        ],
      },
    ]
  },
}

export default nextConfig
