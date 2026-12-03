import type { operations } from '@argos/api/types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { api, type Resposta } from '@/lib/api'

type Evento = Resposta<'obter-eventos'>[number]
type RegraEvento = Resposta<'obter-regras-evento'>[number]
type TipoEvento =
  operations['atualizar-regra-evento']['parameters']['path']['tipo']

// a api envia os eventos ao Telegram a cada 30s; a lista acompanha
const INTERVALO_EVENTOS = 30_000

const useEventos = () => {
  const queryClient = useQueryClient()

  const list = () =>
    useQuery({
      queryKey: ['eventos'],
      queryFn: () => api.get('evento').json<Evento[]>(),
      refetchInterval: INTERVALO_EVENTOS,
    })

  const regras = () =>
    useQuery({
      queryKey: ['regras-evento'],
      queryFn: () => api.get('evento/regra').json<RegraEvento[]>(),
    })

  const updateRegra = useMutation<
    void,
    Error,
    { tipo: TipoEvento; ativo: boolean }
  >({
    mutationFn: async ({ tipo, ativo }) => {
      await api.put(`evento/regra/${tipo}`, { json: { ativo } })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['regras-evento'] })
      toast.success('Aviso atualizado com sucesso!')
    },
    onError(error) {
      toast.error(error.message)
    },
  })

  return { list, regras, updateRegra }
}

export { type Evento, type RegraEvento, type TipoEvento, useEventos }
