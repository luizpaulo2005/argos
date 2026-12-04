import { authClient } from '@/auth/client'

// papel do better-auth (plugin admin); a api em Go barra pelo mesmo papel, isto
// só esconde da tela o que o leitor não pode fazer
const usePermissao = () => {
  const { data: sessao, isPending, refetch } = authClient.useSession()
  const usuario = sessao?.user

  return {
    usuario,
    carregando: isPending,
    ehAdmin: usuario?.role === 'admin',
    doisFatores: usuario?.twoFactorEnabled === true,
    // depois de ligar/desligar o 2FA ou trocar o papel
    recarregar: refetch,
  }
}

export { usePermissao }
