import type { operations } from '@argos/api/types'
import ky, { isHTTPError } from 'ky'

import { authClient } from '@/auth'

import { env } from './env'

const api = ky.create({
  baseUrl: env.EXPO_PUBLIC_API_URL,
  // o cookie vai à mão, do armazenamento seguro; 'include' interferiria
  credentials: 'omit',
  hooks: {
    beforeRequest: [
      async ({ request }) => {
        request.headers.set('Cookie', await authClient.getCookie())
      },
    ],
    beforeError: [
      ({ error }) => {
        if (!isHTTPError(error)) return error

        // sessão expirada: confere de novo e o layout volta para o login
        if (error.response.status === 401) {
          authClient.$store.notify('$sessionSignal')
        }
        if (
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

export { api, type Resposta }
