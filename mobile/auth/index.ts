import { expoClient } from '@better-auth/expo/client'
import { adminClient, twoFactorClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'
import { router } from 'expo-router'
import * as SecureStore from 'expo-secure-store'

import { env } from '@/lib/env'

const authClient = createAuthClient({
  baseURL: env.EXPO_PUBLIC_BETTER_AUTH_URL,
  plugins: [
    // guarda o cookie de sessão no Keychain (iOS) / Keystore (Android)
    expoClient({
      scheme: 'argos',
      storagePrefix: 'argos',
      storage: SecureStore,
    }),
    // senha certa + verificação em duas etapas ligada: pede o código em /2fa
    twoFactorClient({
      onTwoFactorRedirect() {
        router.push('/2fa')
      },
    }),
    adminClient(),
  ],
})

// offline o pedido falha, mas o expoClient já apagou a sessão local antes de
// enviá-lo: o logout vale mesmo sem servidor
const sair = () => authClient.signOut().catch(() => undefined)

export { authClient, sair }
