import { router } from 'expo-router'
import { useState } from 'react'

import { type Alerta, useAlertas } from '@/hooks/use-alertas'
import { useRefresh } from '@/hooks/use-refresh'
import {
  formatarPorcentagem,
  formatarTemperatura,
  formatarTempoRelativo,
} from '@/lib/formatar'

type Filtro = 'ativos' | 'historico'

const filtros: { valor: Filtro; titulo: string }[] = [
  { valor: 'ativos', titulo: 'Ativos' },
  { valor: 'historico', titulo: 'Histórico' },
]

const nomes: Record<string, string> = {
  offline: 'Offline',
  cpu: 'CPU',
  memoria: 'Memória',
  disco: 'Disco',
  temperatura: 'Temperatura',
}

const descreverAlerta = ({ tipo, alvo, valor }: Alerta) => {
  const nome = [nomes[tipo] ?? tipo, alvo].filter(Boolean).join(' ')

  if (tipo === 'offline') return nome
  if (tipo === 'temperatura') return `${nome} · ${formatarTemperatura(valor)}`
  return `${nome} · ${formatarPorcentagem(valor)}`
}

const situacaoAlerta = ({ iniciadoEm, resolvidoEm }: Alerta) => {
  const inicio = `Início ${formatarTempoRelativo(iniciadoEm)}`

  return resolvidoEm
    ? `${inicio} · resolvido ${formatarTempoRelativo(resolvidoEm)}`
    : inicio
}

const abrirAlerta = ({ dispositivoId }: Alerta) =>
  router.push({ pathname: '/dispositivo/[id]', params: { id: dispositivoId } })

const abrirRegras = () => router.push('/regras-alerta')

const useListaAlerta = () => {
  const [filtro, setFiltro] = useState<Filtro>('ativos')
  const {
    data = [],
    error,
    isLoading,
    refetch,
  } = useAlertas(filtro === 'ativos')
  const { isRefreshing, refresh } = useRefresh(refetch)

  return {
    data,
    error,
    isLoading,
    isRefreshing,
    refresh,
    filtro,
    setFiltro,
    mensagemVazio:
      error?.message ??
      (filtro === 'ativos'
        ? 'Nenhum alerta ativo no momento.'
        : 'Nenhum alerta registrado até agora.'),
  }
}

export {
  abrirAlerta,
  abrirRegras,
  descreverAlerta,
  type Filtro,
  filtros,
  situacaoAlerta,
  useListaAlerta,
}
