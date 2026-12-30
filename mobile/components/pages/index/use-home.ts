import { useQuery } from '@tanstack/react-query'

import { useDispositivos } from '@/hooks/use-dispositivos'
import { api, type Resposta } from '@/lib/api'

type Alerta = Resposta<'obter-alertas'>[number]

const useHome = () => {
  const dispositivos = useDispositivos()
  const alertas = useQuery({
    queryKey: ['alertas', true],
    queryFn: () =>
      api
        .get('alerta', { searchParams: { somenteAtivos: true } })
        .json<Alerta[]>(),
    // a api avalia os alertas a cada 30s
    refetchInterval: 30_000,
  })

  const online = dispositivos.data?.filter(({ online }) => online)
  const offline = dispositivos.data?.filter(({ online }) => !online)

  return {
    // null = não carregou: mostrar 0 seria dizer que está tudo bem
    resumo: {
      total: dispositivos.data?.length ?? null,
      online: online?.length ?? null,
      offline: offline?.length ?? null,
      alertasAtivos: alertas.data?.length ?? null,
    },
    carregou: !!dispositivos.data,
    offline: offline ?? [],
    maiorCpu: (online ?? []).sort((a, b) => b.cpuUso - a.cpuUso).slice(0, 5),
    error: dispositivos.error ?? alertas.error,
    isLoading: dispositivos.isLoading,
    refetch: () => Promise.all([dispositivos.refetch(), alertas.refetch()]),
  }
}

export { useHome }
