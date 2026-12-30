import { authClient } from '@/auth'

const useConta = () => {
  const { data: session } = authClient.useSession()
  const usuario = session?.user

  return [
    { label: 'Nome', value: usuario?.name },
    { label: 'E-mail', value: usuario?.email },
    {
      label: 'Cargo',
      value: usuario?.role === 'admin' ? 'Administrador' : 'Leitor',
    },
    {
      label: 'Duas etapas',
      value: usuario?.twoFactorEnabled ? 'Ativada' : 'Desativada',
    },
  ]
}

export { useConta }
