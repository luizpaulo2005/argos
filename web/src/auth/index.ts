import { expo } from '@better-auth/expo'
import { betterAuth } from 'better-auth'
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from 'better-auth/api'
import { admin, twoFactor } from 'better-auth/plugins'
import { Pool } from 'pg'
import { v7 as uuidv7 } from 'uuid'

import { env } from '@/lib/env'
import { envServer } from '@/lib/env-server'

import { ac, roles } from './permissoes'

const pool = new Pool({ connectionString: envServer.DATABASE_URL })

// sem nenhum admin, ninguém mais consegue administrar o sistema
const protegerUltimoAdmin = createAuthMiddleware(async (ctx) => {
  if (!ctx.path.startsWith('/admin/')) {
    return
  }

  // mesma regra do middleware Admin da api: só senha não basta para administrar
  const sessao = await getSessionFromCtx(ctx)
  if (sessao && !sessao.user.twoFactorEnabled) {
    throw new APIError('FORBIDDEN', {
      message:
        'Ative a verificação em duas etapas em Segurança da conta para fazer isso.',
    })
  }

  if (ctx.path !== '/admin/set-role' && ctx.path !== '/admin/remove-user') {
    return
  }
  const novoPapel = [ctx.body?.role].flat()
  if (ctx.path === '/admin/set-role' && novoPapel.includes('admin')) {
    return
  }

  const { rows } = await pool.query<{ role: string; admins: number }>(
    `SELECT role, (SELECT count(*) FROM "user" WHERE role = 'admin')::int AS admins
     FROM "user" WHERE id = $1`,
    [ctx.body?.userId],
  )
  if (rows[0]?.role === 'admin' && rows[0].admins <= 1) {
    throw new APIError('BAD_REQUEST', {
      message: 'É preciso manter pelo menos um administrador.',
    })
  }
})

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
  database: pool,
  emailAndPassword: {
    enabled: true,
    disableSignUp: !envServer.ALLOW_REGISTRATION,
  },
  plugins: [
    // verificação em duas etapas (TOTP); as tabelas são criadas pela migration da api
    twoFactor({ issuer: 'Argos' }),
    // cargos: admin e leitor (auth/permissoes.ts). O primeiro cadastro vira admin
    // por um gatilho no banco (migration 00012)
    admin({ ac, roles, defaultRole: 'leitor', adminRoles: ['admin'] }),
    // app mobile: não manda Origin; o plugin usa o expo-origin (argos://)
    expo(),
  ],
  hooks: { before: protegerUltimoAdmin },
  // 24h sem uso derruba a sessão (o painel desliga máquinas); renovada a
  // cada hora de uso
  session: {
    expiresIn: 60 * 60 * 24,
    updateAge: 60 * 60,
  },
  // allowedHosts sem protocolo só confia em https://; origens http (VPN)
  // precisam vir explícitas
  trustedOrigins: [...env.NEXT_PUBLIC_ALLOWED_ORIGINS, 'argos://'],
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
