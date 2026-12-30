import { useState } from 'react'

import {
  buscarDispositivos,
  type Dispositivo,
  useDispositivos,
} from '@/hooks/use-dispositivos'
import { useRefresh } from '@/hooks/use-refresh'
import { formatarPorcentagem, formatarTempoRelativo } from '@/lib/formatar'

const descreverDispositivo = (dispositivo: Dispositivo) =>
  `${dispositivo.plataforma || dispositivo.sistema} · ${dispositivo.ip || 'sem IP'}`

// offline: o último valor está velho, melhor não exibir
const situacaoDispositivo = (dispositivo: Dispositivo) =>
  dispositivo.online
    ? `CPU ${formatarPorcentagem(dispositivo.cpuUso)}`
    : formatarTempoRelativo(dispositivo.ultimoContato)

const useListaDispositivo = () => {
  const [busca, setBusca] = useState('')
  const { data = [], error, isLoading, refetch } = useDispositivos()
  const { isRefreshing, refresh } = useRefresh(refetch)

  return {
    data: buscarDispositivos(data, busca),
    error,
    isLoading,
    isRefreshing,
    refresh,
    busca,
    setBusca,
    mensagemVazio: error?.message ?? 'Nenhum dispositivo encontrado.',
  }
}

export { descreverDispositivo, situacaoDispositivo, useListaDispositivo }
