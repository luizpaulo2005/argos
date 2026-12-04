import { headers } from 'next/headers'
import { type NextRequest, NextResponse, type ProxyConfig } from 'next/server'

import { auth } from './auth'
import { envServer } from './lib/env-server'

const publicRoutes = ['/login', '/registrar', '/2fa']

const REDIRECT_WHEN_NOT_AUTHENTICATED = '/login'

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

  return NextResponse.next()
}

export const config: ProxyConfig = {
  matcher: ['/((?!api|_next/static|_next/image|.*\\.png$).*)'],
}
