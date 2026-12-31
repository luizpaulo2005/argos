import { authClient } from '@/auth'

// a api barra pelo mesmo papel; isto só esconde o que não dá para usar
const usePermissao = () => {
  const { data: sessao } = authClient.useSession()

  return { ehAdmin: sessao?.user.role === 'admin' }
}

export { usePermissao }
