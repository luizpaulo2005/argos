import { useQuery } from '@tanstack/react-query'

import { api, type Resposta } from '@/lib/api'

type Dispositivo = Resposta<'obter-dispositivos'>[number]

// mesmo intervalo de coleta do agente: buscar mais rápido não traz dado novo
const INTERVALO_COLETA = 30_000

const useDispositivos = () =>
  useQuery({
    queryKey: ['dispositivos'],
    queryFn: () => api.get('dispositivo').json<Dispositivo[]>(),
    refetchInterval: INTERVALO_COLETA,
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

export { buscarDispositivos, type Dispositivo, useDispositivos }
