import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { api, type Resposta } from '@/lib/api'

type Alerta = Resposta<'obter-alertas'>[number]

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

export { type Alerta, useAlertas }
