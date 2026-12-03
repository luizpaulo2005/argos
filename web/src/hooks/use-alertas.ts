import type { operations } from '@argos/api/types'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { toast } from 'sonner'

import { api, type Resposta } from '@/lib/api'

type Alerta = Resposta<'obter-alertas'>[number]
type RegraAlerta = Resposta<'obter-regras-alerta'>[number]
type TipoRegra =
  operations['atualizar-regra-alerta']['parameters']['path']['tipo']
type DadosRegra = Pick<RegraAlerta, 'limite' | 'minutos' | 'ativo'>

// a api avalia os alertas a cada 30s
const INTERVALO_AVALIACAO = 30_000

const useAlertas = () => {
  const queryClient = useQueryClient()

  const list = (somenteAtivos: boolean) =>
    useQuery({
      queryKey: ['alertas', somenteAtivos],
      queryFn: () =>
        api.get('alerta', { searchParams: { somenteAtivos } }).json<Alerta[]>(),
      refetchInterval: INTERVALO_AVALIACAO,
      // trocar entre ativos e histórico mantém a tabela até a nova lista chegar
      placeholderData: keepPreviousData,
    })

  const regras = () =>
    useQuery({
      queryKey: ['regras-alerta'],
      queryFn: () => api.get('alerta/regra').json<RegraAlerta[]>(),
    })

  const updateRegra = useMutation<
    void,
    Error,
    { tipo: TipoRegra; dados: DadosRegra }
  >({
    mutationFn: async ({ tipo, dados }) => {
      await api.put(`alerta/regra/${tipo}`, { json: dados })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['regras-alerta'] })
      toast.success('Regra atualizada com sucesso!')
    },
    onError(error) {
      toast.error(error.message)
    },
  })

  return { list, regras, updateRegra }
}

export {
  type Alerta,
  type DadosRegra,
  type RegraAlerta,
  type TipoRegra,
  useAlertas,
}
