import type { operations } from '@argos/api/types'
import ky, { isHTTPError } from 'ky'

import { env } from './env'

// NEXT_PUBLIC_API_URL é fixada no build; aberto por uma origem extra (rede
// local, VPN...), a API segue o host do browser
const resolverApiUrl = () => {
  if (
    typeof window === 'undefined' ||
    !env.NEXT_PUBLIC_ALLOWED_ORIGINS.some(
      (origin) => new URL(origin).origin === window.location.origin,
    )
  ) {
    return env.NEXT_PUBLIC_API_URL
  }

  return env.NEXT_PUBLIC_API_URL.replace(
    new URL(env.NEXT_PUBLIC_API_URL).hostname,
    window.location.hostname,
  )
}

const apiUrl = resolverApiUrl()

const api = ky.create({
  baseUrl: apiUrl,
  credentials: 'include',
  hooks: {
    beforeError: [
      ({ error }) => {
        if (
          isHTTPError(error) &&
          typeof error.data === 'object' &&
          error.data !== null &&
          'message' in error.data
        ) {
          error.message = String(error.data.message)
        }

        return error
      },
    ],
  },
})

// corpo da resposta 200 de uma operação do contrato OpenAPI da api
type Resposta<T extends keyof operations> = NonNullable<
  operations[T]['responses'] extends {
    200: { content: { 'application/json': infer R } }
  }
    ? R
    : never
>

export { api, apiUrl, type Resposta }
