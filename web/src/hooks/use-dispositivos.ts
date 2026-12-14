import type { operations } from '@argos/api/types'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { toast } from 'sonner'

import { api, type Resposta } from '@/lib/api'

// tipos tirados do contrato OpenAPI da api (pnpm --filter @argos/api types)

type Dispositivo = Resposta<'obter-dispositivos'>[number]
type DetalheDispositivo = Resposta<'obter-dispositivo'>
type Metrica = Resposta<'obter-metricas-dispositivo'>[number]
type ComandoInstalacao = Resposta<'obter-comando-instalacao'>
type TipoComando =
  operations['enviar-comando']['requestBody']['content']['application/json']['tipo']
type ResultadoAtualizacao = Resposta<'atualizar-agentes'>
type Periodo = NonNullable<
  NonNullable<
    operations['obter-metricas-dispositivo']['parameters']['query']
  >['periodo']
>

// mesmo intervalo de coleta do agente: buscar mais rápido não traz dado novo
const INTERVALO_COLETA = 30_000

const useDispositivos = () => {
  const queryClient = useQueryClient()

  const list = () =>
    useQuery({
      queryKey: ['dispositivos'],
      queryFn: () => api.get('dispositivo').json<Dispositivo[]>(),
      refetchInterval: INTERVALO_COLETA,
    })

  const get = (id: string) =>
    useQuery({
      queryKey: ['dispositivos', id],
      queryFn: () => api.get(`dispositivo/${id}`).json<DetalheDispositivo>(),
      refetchInterval: INTERVALO_COLETA,
    })

  const metricas = (id: string, periodo: Periodo) =>
    useQuery({
      queryKey: ['dispositivos', id, 'metricas', periodo],
      queryFn: () =>
        api
          .get(`dispositivo/${id}/metricas`, { searchParams: { periodo } })
          .json<Metrica[]>(),
      refetchInterval: INTERVALO_COLETA,
      // trocar o período mantém o gráfico anterior até o novo chegar
      placeholderData: keepPreviousData,
    })

  const comandoInstalacao = (enabled: boolean) =>
    useQuery({
      queryKey: ['comando-instalacao'],
      queryFn: () =>
        api.get('agente/comando-instalacao').json<ComandoInstalacao>(),
      enabled,
    })

  const rename = useMutation<void, Error, { id: string; nome: string }>({
    mutationFn: async ({ id, nome }) => {
      await api.patch(`dispositivo/${id}`, { json: { nome } })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dispositivos'] })
      toast.success('Dispositivo renomeado com sucesso!')
    },
    onError(error) {
      toast.error(error.message)
    },
  })

  const setPessoal = useMutation<void, Error, { id: string; pessoal: boolean }>(
    {
      mutationFn: async ({ id, pessoal }) => {
        await api.put(`dispositivo/${id}/pessoal`, { json: { pessoal } })
      },
      onSuccess: (_, { pessoal }) => {
        queryClient.invalidateQueries({ queryKey: ['dispositivos'] })
        toast.success(
          pessoal
            ? 'Marcado como pessoal: sem desligar/reiniciar e sem alerta de offline.'
            : 'Marcado como dispositivo da empresa.',
        )
      },
      onError(error) {
        toast.error(error.message)
      },
    },
  )

  const comando = useMutation<void, Error, { id: string; tipo: TipoComando }>({
    mutationFn: async ({ id, tipo }) => {
      await api.post(`dispositivo/${id}/comando`, { json: { tipo } })
    },
    onSuccess: (_, { tipo }) => {
      const mensagens: Record<TipoComando, string> = {
        desligar: 'O dispositivo desliga em até 1 minuto e meio.',
        reiniciar: 'O dispositivo reinicia em até 1 minuto e meio.',
        atualizar: 'O agente confere a atualização em até 30 segundos.',
        'reiniciar-agente': 'O agente reinicia em até 30 segundos.',
      }
      toast.success(mensagens[tipo])
    },
    onError(error) {
      toast.error(error.message)
    },
  })

  const atualizarAgentes = useMutation<ResultadoAtualizacao, Error>({
    mutationFn: () =>
      api.post('dispositivo/atualizar-agentes').json<ResultadoAtualizacao>(),
    onSuccess: ({ enviados, ignorados }) => {
      toast.success(
        `${enviados} agente(s) vão conferir a atualização em até 30 segundos.` +
          (ignorados ? ` ${ignorados} offline ou anteriores à 0.5.0.` : ''),
      )
    },
    onError(error) {
      toast.error(error.message)
    },
  })

  const remove = useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await api.delete(`dispositivo/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dispositivos'] })
      toast.success('Dispositivo removido com sucesso!')
    },
    onError(error) {
      toast.error(error.message)
    },
  })

  return {
    list,
    get,
    metricas,
    comandoInstalacao,
    rename,
    setPessoal,
    comando,
    atualizarAgentes,
    remove,
  }
}

export {
  type ComandoInstalacao,
  type DetalheDispositivo,
  type Dispositivo,
  type Metrica,
  type Periodo,
  type TipoComando,
  useDispositivos,
}
