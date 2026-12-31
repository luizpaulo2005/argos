import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'

import type { Grafico } from '@/components/grafico-metrica'
import {
  type DetalheDispositivo,
  type Periodo,
  useDispositivo,
  useMetricas,
} from '@/hooks/use-dispositivos'
import { useRefresh } from '@/hooks/use-refresh'
import {
  formatarBytes,
  formatarDuracao,
  formatarPorcentagem,
  formatarTemperatura,
  formatarTempoRelativo,
} from '@/lib/formatar'

type Linha = { label: string; value: string }
type Grupo = { titulo: string; linhas: Linha[] }
// progresso de 0 a 1
type Medidor = { nome: string; valor: string; progresso: number }

const periodos: Periodo[] = ['1h', '6h', '24h', '7d', '30d']

const tiposSensor: Record<string, string> = {
  cpu: 'Processador',
  gpu: 'Vídeo',
  disco: 'Armazenamento',
  bateria: 'Bateria',
  outro: 'Outros',
}

// acima disso o componente já está quente para uso normal
const ALERTA_CELSIUS = 80

const juntar = (...partes: (string | number | false | null | undefined)[]) =>
  partes.filter(Boolean).join(' · ') || '—'

const fracao = (parte: number, total: number) =>
  total ? Math.min(Math.max(parte / total, 0), 1) : 0

const resumir = (dispositivo: DetalheDispositivo): Linha[] => [
  {
    label: 'Situação',
    value: juntar(
      dispositivo.online ? 'Online' : 'Offline',
      dispositivo.pessoal && 'Pessoal',
      `visto ${formatarTempoRelativo(dispositivo.ultimoContato)}`,
    ),
  },
  {
    label: 'Sistema',
    value: `${dispositivo.plataforma} ${dispositivo.versaoSistema}`,
  },
  { label: 'Hostname', value: dispositivo.hostname },
  { label: 'IP', value: dispositivo.ip || 'sem IP' },
  { label: 'CPU', value: formatarPorcentagem(dispositivo.cpuUso) },
  {
    label: 'Memória',
    value: `${formatarBytes(dispositivo.memoriaUsada)} de ${formatarBytes(dispositivo.memoriaTotal)} (${formatarPorcentagem(fracao(dispositivo.memoriaUsada, dispositivo.memoriaTotal) * 100)})`,
  },
  {
    label: 'Temperatura da CPU',
    value: formatarTemperatura(dispositivo.temperaturaCpu),
  },
  { label: 'Ligado há', value: formatarDuracao(dispositivo.uptime) },
  {
    label: 'Agente',
    value: juntar(
      `v${dispositivo.versaoAgente}`,
      dispositivo.kernel,
      dispositivo.arquitetura,
    ),
  },
]

const medirDiscos = (dispositivo: DetalheDispositivo): Medidor[] =>
  (dispositivo.discos ?? []).map(({ ponto, usado, total }) => ({
    nome: ponto,
    valor: `${formatarBytes(usado)} de ${formatarBytes(total)} (${formatarPorcentagem(fracao(usado, total) * 100)})`,
    progresso: fracao(usado, total),
  }))

// escala de 0 a 100 °C
const medirTemperaturas = (dispositivo: DetalheDispositivo): Medidor[] =>
  (dispositivo.temperaturas ?? []).map(({ nome, tipo, valor }) => ({
    nome: `${nome} (${tiposSensor[tipo] ?? tipo})`,
    valor: `${formatarTemperatura(valor)}${valor >= ALERTA_CELSIUS ? ' · quente' : ''}`,
    progresso: fracao(valor, 100),
  }))

// nulo em dispositivo sem bateria, embora o contrato não marque
const descreverBateria = (dispositivo: DetalheDispositivo) => {
  const bateria = dispositivo.bateria as DetalheDispositivo['bateria'] | null
  if (!bateria) return null

  const saude = dispositivo.inventario?.bateria
  const situacao = bateria.carregando
    ? 'Carregando'
    : bateria.naTomada
      ? 'Na tomada'
      : 'Na bateria'

  return {
    medidor: {
      nome: situacao,
      valor: formatarPorcentagem(bateria.carga),
      progresso: fracao(bateria.carga, 100),
    },
    linhas: saude
      ? [
          {
            label: 'Saúde',
            value: `${formatarPorcentagem(saude.saude)} da capacidade original`,
          },
          { label: 'Ciclos de carga', value: String(saude.ciclos || '—') },
        ]
      : [
          {
            label: 'Saúde e ciclos',
            value: 'Aparecem no próximo inventário (até 6h).',
          },
        ],
  }
}

const descreverHardware = (dispositivo: DetalheDispositivo): Grupo[] => {
  // vem nulo até o agente enviar o 1º inventário
  const inventario = dispositivo.inventario as
    DetalheDispositivo['inventario'] | null
  if (!inventario) {
    return [
      {
        titulo: 'Hardware',
        linhas: [
          {
            label: 'Inventário',
            value:
              'O agente ainda não enviou. Precisa da versão 0.2.0 ou mais nova.',
          },
        ],
      },
    ]
  }

  const { processador } = inventario
  const grupos: Grupo[] = [
    {
      titulo: 'Hardware',
      linhas: [
        {
          label: 'Equipamento',
          value:
            [inventario.fabricante, inventario.modelo]
              .filter(Boolean)
              .join(' ') || '—',
        },
        { label: 'Nº de série', value: inventario.numeroSerie || '—' },
        { label: 'Placa-mãe', value: inventario.placaMae || '—' },
        { label: 'BIOS / firmware', value: inventario.bios || '—' },
        {
          label: 'Processador',
          value: juntar(
            processador.modelo,
            processador.nucleos && `${processador.nucleos} núcleos`,
            processador.threads && `${processador.threads} threads`,
            processador.frequenciaMhz &&
              `${(processador.frequenciaMhz / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} GHz`,
          ),
        },
        { label: 'Memória', value: formatarBytes(inventario.memoriaTotal) },
        { label: 'Vídeo', value: (inventario.gpus ?? []).join(', ') || '—' },
        ...(dispositivo.inventarioEm
          ? [
              {
                label: 'Inventário atualizado',
                value: formatarTempoRelativo(dispositivo.inventarioEm),
              },
            ]
          : []),
      ],
    },
    {
      titulo: 'Memórias',
      linhas: (inventario.memorias ?? []).map((memoria) => ({
        label: memoria.slot || 'Módulo',
        value: juntar(
          formatarBytes(memoria.tamanho),
          memoria.tipo,
          memoria.velocidadeMts && `${memoria.velocidadeMts} MT/s`,
          memoria.fabricante,
          memoria.modelo,
          memoria.numeroSerie && `Nº ${memoria.numeroSerie}`,
        ),
      })),
    },
    {
      titulo: 'Discos físicos',
      linhas: (inventario.discosFisicos ?? []).map((disco) => ({
        label: disco.modelo || 'Disco',
        value: juntar(
          formatarBytes(disco.tamanho),
          disco.tipo,
          disco.interface,
          disco.numeroSerie && `Nº ${disco.numeroSerie}`,
        ),
      })),
    },
    {
      titulo: 'Monitores',
      linhas: (inventario.monitores ?? []).map((monitor) => ({
        label:
          [monitor.fabricante, monitor.modelo].filter(Boolean).join(' ') ||
          'Monitor',
        value: juntar(
          monitor.resolucao,
          monitor.numeroSerie && `Nº ${monitor.numeroSerie}`,
        ),
      })),
    },
    {
      titulo: 'Interfaces de rede',
      linhas: (inventario.interfaces ?? []).map((item) => ({
        label: item.nome,
        value: juntar(item.mac, (item.ips ?? []).join(', ')),
      })),
    },
  ]

  return grupos.filter(({ linhas }) => linhas.length > 0)
}

const useDispositivoDetalhe = () => {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [periodo, setPeriodo] = useState<Periodo>('1h')
  const { data: dispositivo, error, isLoading, refetch } = useDispositivo(id)
  const metricas = useMetricas(id, periodo)
  const { isRefreshing, refresh } = useRefresh(() =>
    Promise.all([refetch(), metricas.refetch()]),
  )

  const serie = metricas.data ?? []
  // 0 = sem sensor naquele intervalo
  const temperaturas = serie.map((m) => m.temperaturaCpu || null)
  // -1 = sem bateria naquele intervalo (0% é carga válida)
  const cargas = serie.map((m) => (m.bateriaCarga >= 0 ? m.bateriaCarga : null))
  const paraMbits = (bytes: number) => (bytes * 8) / 1_000_000

  // memória em % (o total muda pouco) e rede em Mbit/s (unidade de link)
  const graficos: Grafico[] = [
    {
      titulo: 'CPU',
      unidade: '%',
      maximo: 100,
      series: [{ rotulo: 'CPU', valores: serie.map((m) => m.cpuUso) }],
    },
    {
      titulo: 'Memória',
      unidade: '%',
      maximo: 100,
      series: [
        {
          rotulo: 'Memória',
          valores: serie.map(
            (m) => fracao(m.memoriaUsada, m.memoriaTotal) * 100,
          ),
        },
      ],
    },
    {
      titulo: 'Rede',
      unidade: 'Mbit/s',
      series: [
        {
          rotulo: 'Recebido',
          valores: serie.map((m) => paraMbits(m.redeRecebidosBps)),
        },
        {
          rotulo: 'Enviado',
          valores: serie.map((m) => paraMbits(m.redeEnviadosBps)),
        },
      ],
    },
  ]
  if (temperaturas.some((valor) => valor !== null)) {
    graficos.push({
      titulo: 'Temperatura da CPU',
      unidade: '°C',
      series: [{ rotulo: 'CPU', valores: temperaturas }],
    })
  }
  if (cargas.some((valor) => valor !== null)) {
    graficos.push({
      titulo: 'Bateria',
      unidade: '%',
      maximo: 100,
      series: [{ rotulo: 'Carga', valores: cargas }],
    })
  }

  return {
    dispositivo,
    isLoading,
    mensagemErro: error?.message ?? 'Dispositivo não encontrado.',
    isRefreshing,
    refresh,
    periodo,
    setPeriodo,
    graficos,
    // o que todos os gráficos têm em comum
    eixo: {
      momentos: serie.map((m) => m.momento),
      periodoLongo: periodo === '7d' || periodo === '30d',
      mensagem: serie.length
        ? null
        : (metricas.error?.message ??
          (metricas.isLoading ? 'Carregando…' : 'Sem coletas no período.')),
    },
  }
}

export {
  descreverBateria,
  descreverHardware,
  type Linha,
  medirDiscos,
  medirTemperaturas,
  type Medidor,
  periodos,
  resumir,
  useDispositivoDetalhe,
}
