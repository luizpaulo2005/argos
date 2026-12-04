import { headers } from 'next/headers'
import { type NextRequest, NextResponse, type ProxyConfig } from 'next/server'

import { auth } from './auth'
import { envServer } from './lib/env-server'

const publicRoutes = ['/login', '/registrar', '/2fa']

const REDIRECT_WHEN_NOT_AUTHENTICATED = '/login'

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

// o React usa eval em dev (hot reload e stack de erro do servidor); produção não
const devScriptSrc =
  process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''

// script só com o nonce da requisição (o Next aplica nos dele); style segue
// com 'unsafe-inline' porque radix e recharts usam style inline.
// Sem upgrade-insecure-requests: as origens da VPN podem ser http
const montarCsp = (nonce: string) =>
  [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${devScriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    `connect-src 'self' ${apiUrls}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; ')

// nonce novo a cada página: o root layout lê o x-nonce, o que deixa toda
// página dinâmica (página estática não teria nonce e o CSP barraria os scripts)
const comCsp = (request: NextRequest) => {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const csp = montarCsp(nonce)

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const proxy = async (request: NextRequest) => {
  const path = request.nextUrl.pathname

  if (!envServer.ALLOW_REGISTRATION && path === '/registrar') {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = REDIRECT_WHEN_NOT_AUTHENTICATED
    return NextResponse.redirect(redirectUrl)
  }

  const isPublicRoute = publicRoutes.includes(path)
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session && !isPublicRoute) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = REDIRECT_WHEN_NOT_AUTHENTICATED
    return NextResponse.redirect(redirectUrl)
  }

  // logado não precisa ver login/registrar
  if (session && isPublicRoute) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/'
    return NextResponse.redirect(redirectUrl)
  }

  return comCsp(request)
}

export const config: ProxyConfig = {
  // svg: o favicon (app/icon.svg) também carrega na tela de login
  matcher: ['/((?!api|_next/static|_next/image|.*\\.(?:png|svg)$).*)'],
}
