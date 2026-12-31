import { adminClient, twoFactorClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

import { ac, roles } from './permissoes'

const authClient = createAuthClient({
  plugins: [
    // senha certa + verificação em duas etapas ligada: pede o código em /2fa
    twoFactorClient({
      onTwoFactorRedirect() {
        // fora de componente não há useRouter
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = '/2fa'
      },
    }),
    adminClient({ ac, roles }),
  ],
})

export { authClient }
