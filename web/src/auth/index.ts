import { betterAuth } from 'better-auth'
import { Pool } from 'pg'
import { v7 as uuidv7 } from 'uuid'

import { env } from '@/lib/env'
import { envServer } from '@/lib/env-server'

// O web é o servidor de auth; a api em Go só valida o cookie de sessão com o
// mesmo BETTER_AUTH_SECRET e consulta a tabela session
const auth = betterAuth({
  secret: envServer.BETTER_AUTH_SECRET,
  // Com NEXT_PUBLIC_ALLOWED_ORIGINS, a URL base é resolvida pelo host de cada
  // requisição (rede local, VPN...); host fora da lista cai no BETTER_AUTH_URL
  baseURL: env.NEXT_PUBLIC_ALLOWED_ORIGINS.length
    ? {
        allowedHosts: [
          envServer.BETTER_AUTH_URL,
          ...env.NEXT_PUBLIC_ALLOWED_ORIGINS,
        ].map((origin) => new URL(origin).host),
        fallback: envServer.BETTER_AUTH_URL,
      }
    : envServer.BETTER_AUTH_URL,
  database: new Pool({ connectionString: envServer.DATABASE_URL }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: !envServer.ALLOW_REGISTRATION,
  },
  // 30 dias, renovada a cada dia de uso
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  // allowedHosts sem protocolo só confia em https://; origens http (VPN)
  // precisam vir explícitas
  trustedOrigins: env.NEXT_PUBLIC_ALLOWED_ORIGINS,
  advanced: {
    // a api em Go procura o cookie com e sem o prefixo __Secure-
    useSecureCookies: envServer.BETTER_AUTH_URL?.startsWith('https://'),
    // atrás do Caddy a requisição chega em http: o baseURL dinâmico usa o
    // X-Forwarded-Proto (só o Caddy acessa o app, via 127.0.0.1)
    trustedProxyHeaders: true,
    database: {
      generateId: () => uuidv7(),
    },
  },
})

export { auth }
