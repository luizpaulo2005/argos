import { QueryClientProvider } from '@tanstack/react-query'
import { type ReactNode, useEffect } from 'react'

import { authClient } from '@/auth'
import { queryClient } from '@/lib/query-client'

const QueryProvider = ({ children }: { children: ReactNode }) => {
  const { data: session } = authClient.useSession()
  const userId = session?.user.id

  // saiu da conta: o próximo usuário não vê dados do anterior
  useEffect(() => () => queryClient.clear(), [userId])

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

export { QueryProvider }
