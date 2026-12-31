import type { operations } from '@argos/api/types'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import { api, type Resposta } from '@/lib/api'

type Alerta = Resposta<'obter-alertas'>[number]
type RegraAlerta = Resposta<'obter-regras-alerta'>[number]
type TipoRegra =
  operations['atualizar-regra-alerta']['parameters']['path']['tipo']
type DadosRegra = Pick<RegraAlerta, 'limite' | 'minutos' | 'ativo'>

// a api avalia os alertas a cada 30s
const INTERVALO_AVALIACAO = 30_000

const useAlertas = (somenteAtivos: boolean) =>
  useQuery({
    queryKey: ['alertas', somenteAtivos],
    queryFn: () =>
      api.get('alerta', { searchParams: { somenteAtivos } }).json<Alerta[]>(),
    refetchInterval: INTERVALO_AVALIACAO,
    // trocar entre ativos e histórico mantém a lista até a nova chegar
    placeholderData: keepPreviousData,
  })

const useRegrasAlerta = () =>
  useQuery({
    queryKey: ['regras-alerta'],
    queryFn: () => api.get('alerta/regra').json<RegraAlerta[]>(),
  })

const useAtualizarRegraAlerta = () => {
  const queryClient = useQueryClient()

  return useMutation<void, Error, { tipo: TipoRegra; dados: DadosRegra }>({
    mutationFn: async ({ tipo, dados }) => {
      await api.put(`alerta/regra/${tipo}`, { json: dados })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['regras-alerta'] })
    },
  })
}

export {
  type Alerta,
  type RegraAlerta,
  type TipoRegra,
  useAlertas,
  useAtualizarRegraAlerta,
  useRegrasAlerta,
}
