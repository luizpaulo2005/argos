import type { operations } from '@argos/api/types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, type Resposta } from '@/lib/api'

type RegraEvento = Resposta<'obter-regras-evento'>[number]
type TipoEvento =
  operations['atualizar-regra-evento']['parameters']['path']['tipo']

const queryKey = ['regras-evento']

const useRegrasEvento = () =>
  useQuery({
    queryKey,
    queryFn: () => api.get('evento/regra').json<RegraEvento[]>(),
  })

const useAtualizarRegraEvento = () => {
  const queryClient = useQueryClient()

  return useMutation<void, Error, { tipo: TipoEvento; ativo: boolean }>({
    mutationFn: async ({ tipo, ativo }) => {
      await api.put(`evento/regra/${tipo}`, { json: { ativo } })
    },
    // já troca na lista: a chave não volta ao valor antigo enquanto recarrega
    onSuccess: (_, { tipo, ativo }) => {
      queryClient.setQueryData<RegraEvento[]>(queryKey, (regras) =>
        regras?.map((regra) =>
          regra.tipo === tipo ? { ...regra, ativo } : regra,
        ),
      )
    },
  })
}

export { type TipoEvento, useAtualizarRegraEvento, useRegrasEvento }
