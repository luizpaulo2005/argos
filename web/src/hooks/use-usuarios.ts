import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { authClient } from '@/auth/client'

type Papel = 'admin' | 'leitor'

// gestão de usuários pelo plugin admin do better-auth (rotas /api/auth/admin/*)
const useUsuarios = () => {
  const queryClient = useQueryClient()

  const list = () =>
    useQuery({
      queryKey: ['usuarios'],
      queryFn: async () => {
        const { data, error } = await authClient.admin.listUsers({
          query: { limit: 200, sortBy: 'name' },
        })
        if (error) throw new Error(error.message)
        return data.users
      },
    })

  const setRole = useMutation<void, Error, { userId: string; role: Papel }>({
    mutationFn: async ({ userId, role }) => {
      const { error } = await authClient.admin.setRole({ userId, role })
      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      toast.success('Cargo atualizado com sucesso!')
    },
    onError(error) {
      toast.error(error.message)
    },
  })

  return { list, setRole }
}

export { type Papel, useUsuarios }
