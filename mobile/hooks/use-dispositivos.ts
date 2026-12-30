import type { operations } from '@argos/api/types'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { api, type Resposta } from '@/lib/api'

type Dispositivo = Resposta<'obter-dispositivos'>[number]
type DetalheDispositivo = Resposta<'obter-dispositivo'>
type Metrica = Resposta<'obter-metricas-dispositivo'>[number]
type Periodo = NonNullable<
  NonNullable<
    operations['obter-metricas-dispositivo']['parameters']['query']
  >['periodo']
>

// mesmo intervalo de coleta do agente: buscar mais rápido não traz dado novo
const INTERVALO_COLETA = 30_000

const useDispositivos = () =>
  useQuery({
    queryKey: ['dispositivos'],
    queryFn: () => api.get('dispositivo').json<Dispositivo[]>(),
    refetchInterval: INTERVALO_COLETA,
  })

const useDispositivo = (id: string) =>
  useQuery({
    queryKey: ['dispositivos', id],
    queryFn: () => api.get(`dispositivo/${id}`).json<DetalheDispositivo>(),
    refetchInterval: INTERVALO_COLETA,
  })

const useMetricas = (id: string, periodo: Periodo) =>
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

const buscarDispositivos = (dispositivos: Dispositivo[], termo: string) => {
  const busca = termo.trim().toLowerCase()
  if (!busca) return dispositivos

  return dispositivos.filter((dispositivo) =>
    [
      dispositivo.nome,
      dispositivo.hostname,
      dispositivo.ip,
      dispositivo.plataforma,
    ].some((campo) => campo?.toLowerCase().includes(busca)),
  )
}

export {
  buscarDispositivos,
  type DetalheDispositivo,
  type Dispositivo,
  type Periodo,
  useDispositivo,
  useDispositivos,
  useMetricas,
}
