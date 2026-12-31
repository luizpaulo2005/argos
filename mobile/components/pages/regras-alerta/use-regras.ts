import { zodResolver } from '@hookform/resolvers/zod'
import * as Haptics from 'expo-haptics'
import { useForm } from 'react-hook-form'

import {
  type RegraAlerta,
  type TipoRegra,
  useAtualizarRegraAlerta,
  useRegrasAlerta,
} from '@/hooks/use-alertas'
import { usePermissao } from '@/hooks/use-permissao'
import { useRefresh } from '@/hooks/use-refresh'
import {
  type TipoEvento,
  useAtualizarRegraEvento,
  useRegrasEvento,
} from '@/hooks/use-regras-evento'
import {
  criarRegraSchema,
  type RegraFormData,
  type RegraFormInput,
} from '@/lib/regra-alerta'

type TextoRegra = {
  titulo: string
  descricao: string
  limite: boolean
  minutos: boolean
  unidade?: string
}

// o que cada regra usa: offline não tem limite, disco não tem tempo
const textosRegra: Record<string, TextoRegra> = {
  offline: {
    titulo: 'Offline',
    descricao: 'Agente sem enviar dados pelo tempo definido',
    limite: false,
    minutos: true,
  },
  cpu: {
    titulo: 'CPU',
    descricao: 'Uso acima do limite em todas as coletas do período',
    limite: true,
    minutos: true,
  },
  memoria: {
    titulo: 'Memória',
    descricao: 'Uso acima do limite em todas as coletas do período',
    limite: true,
    minutos: true,
  },
  disco: {
    titulo: 'Disco',
    descricao: 'Qualquer partição acima do limite na última coleta',
    limite: true,
    minutos: false,
  },
  temperatura: {
    titulo: 'Temperatura',
    descricao: 'CPU acima do limite em todas as coletas do período',
    limite: true,
    minutos: true,
    unidade: '°C',
  },
}

const textosEvento: Record<string, { titulo: string; descricao: string }> = {
  'dispositivo-cadastrado': {
    titulo: 'Novo dispositivo cadastrado',
    descricao: 'Avisa uso indevido do token de cadastro',
  },
  'dispositivo-removido': {
    titulo: 'Dispositivo removido',
    descricao: 'Com quem removeu',
  },
  'comando-enviado': {
    titulo: 'Comando enviado',
    descricao: 'Desligar, reiniciar e atualizar, com quem pediu',
  },
  'agente-atualizado': {
    titulo: 'Agente atualizado',
    descricao: 'Resumo por versão, não uma mensagem por máquina',
  },
}

const useRegraForm = (regra: RegraAlerta) => {
  const { ehAdmin } = usePermissao()
  const atualizar = useAtualizarRegraAlerta()
  const texto = textosRegra[regra.tipo]
  const form = useForm<RegraFormInput, unknown, RegraFormData>({
    resolver: zodResolver(criarRegraSchema(regra.tipo)),
    defaultValues: {
      limite: String(regra.limite).replace('.', ','),
      minutos: String(regra.minutos),
      ativo: regra.ativo,
    },
  })

  const handleSalvar = async (dados: RegraFormData) => {
    try {
      await atualizar.mutateAsync({ tipo: regra.tipo as TipoRegra, dados })
      // o que foi salvo vira o ponto de partida: some o botão Salvar
      form.reset(form.getValues())
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    } catch (erro) {
      form.setError('root', {
        message: erro instanceof Error ? erro.message : 'Erro ao salvar.',
      })
    }
  }

  // campo que a regra não usa fica fora da tela; o valor atual segue no envio
  const campos = [
    {
      nome: 'limite' as const,
      rotulo: `Limite (${texto?.unidade ?? '%'})`,
      visivel: texto?.limite,
    },
    {
      nome: 'minutos' as const,
      rotulo: 'Minutos',
      visivel: texto?.minutos,
    },
  ].filter(({ visivel }) => visivel)

  // sem ...form: o useForm devolve sempre o mesmo objeto, e o React Compiler
  // guardaria a primeira cópia, com o formState congelado (erros sumiam)
  return {
    control: form.control,
    formState: form.formState,
    titulo: texto?.titulo ?? regra.tipo,
    descricao: texto?.descricao,
    campos,
    bloqueado: !ehAdmin || form.formState.isSubmitting,
    onSubmit: form.handleSubmit(handleSalvar),
  }
}

const useRegras = () => {
  const { ehAdmin } = usePermissao()
  const alertas = useRegrasAlerta()
  const eventos = useRegrasEvento()
  const atualizarEvento = useAtualizarRegraEvento()
  const { isRefreshing, refresh } = useRefresh(() =>
    Promise.all([alertas.refetch(), eventos.refetch()]),
  )
  const { isPending, variables } = atualizarEvento

  return {
    ehAdmin,
    regras: alertas.data ?? [],
    avisos: (eventos.data ?? []).map(({ tipo, ativo }) => ({
      tipo,
      titulo: textosEvento[tipo]?.titulo ?? tipo,
      descricao: textosEvento[tipo]?.descricao ?? '',
      // mostra o valor novo durante o envio; se falhar, a chave volta
      ativo: isPending && variables.tipo === tipo ? variables.ativo : ativo,
    })),
    avisosBloqueados: !ehAdmin || isPending,
    alternarAviso: (tipo: string, ativo: boolean) =>
      atualizarEvento.mutate({ tipo: tipo as TipoEvento, ativo }),
    erroAviso: atualizarEvento.error?.message,
    isLoading: alertas.isLoading || eventos.isLoading,
    erro: (alertas.error ?? eventos.error)?.message,
    isRefreshing,
    refresh,
  }
}

export { useRegraForm, useRegras }
