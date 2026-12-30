import type { operations } from '@argos/api/types'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'

import { authClient } from '@/auth'
import type { DetalheDispositivo } from '@/hooks/use-dispositivos'
import { api } from '@/lib/api'

type TipoComando =
  operations['enviar-comando']['requestBody']['content']['application/json']['tipo']

type Comando = {
  tipo: TipoComando
  rotulo: string
  // mesmas versões mínimas da api (versaoMinima em enviar-comando.go)
  versaoMinima: string
  enviado: string
  // título da confirmação; sem ele o comando vai direto
  confirmacao?: string
}

const comandos: Comando[] = [
  {
    tipo: 'atualizar',
    rotulo: 'Atualizar agente',
    versaoMinima: '0.5.0',
    enviado: 'O agente confere a atualização em até 30 segundos.',
  },
  {
    tipo: 'reiniciar-agente',
    rotulo: 'Reiniciar agente',
    versaoMinima: '0.6.0',
    enviado: 'O agente reinicia em até 30 segundos.',
  },
  {
    tipo: 'reiniciar',
    rotulo: 'Reiniciar',
    versaoMinima: '0.5.0',
    enviado: 'O dispositivo reinicia em até 1 minuto e meio.',
    confirmacao: 'Reiniciar dispositivo',
  },
  {
    tipo: 'desligar',
    rotulo: 'Desligar',
    versaoMinima: '0.5.0',
    enviado: 'O dispositivo desliga em até 1 minuto e meio.',
    confirmacao: 'Desligar dispositivo',
  },
]

// compara "x.y.z" número a número ("0.10.0" >= "0.5.0")
const versaoAtende = (versao: string, minima: string) => {
  const partes = versao.split('.').map(Number)
  for (const [indice, minimo] of minima.split('.').map(Number).entries()) {
    const atual = partes[indice] || 0
    if (atual !== minimo) return atual > minimo
  }
  return true
}

const useComandos = (dispositivo: DetalheDispositivo) => {
  const { data: sessao } = authClient.useSession()
  const [confirmando, setConfirmando] = useState<Comando | null>(null)
  const envio = useMutation<void, Error, Comando>({
    mutationFn: async ({ tipo }) => {
      await api.post(`dispositivo/${dispositivo.id}/comando`, { json: { tipo } })
    },
  })

  const disponiveis = comandos.filter(
    ({ versaoMinima, confirmacao }) =>
      versaoAtende(dispositivo.versaoAgente, versaoMinima) &&
      // aparelho pessoal: o painel não desliga nem reinicia a máquina de alguém
      !(dispositivo.pessoal && confirmacao),
  )

  // offline: o agente não buscaria o comando (expira em 5 min)
  const aviso = envio.isPending
    ? 'Enviando…'
    : !dispositivo.online
      ? 'Dispositivo offline: não recebe comandos.'
      : disponiveis.length === 0
        ? `Agente ${dispositivo.versaoAgente} não recebe comandos; atualiza sozinho em até 1h.`
        : (envio.error?.message ??
          (envio.isSuccess ? envio.variables.enviado : null))

  return {
    // a api barra pelo mesmo papel; isto só esconde o que não dá para usar
    ehAdmin: sessao?.user.role === 'admin',
    comandos: disponiveis,
    desabilitado: !dispositivo.online || envio.isPending,
    aviso,
    confirmando,
    textoConfirmacao: `${dispositivo.nome} recebe o comando em até 30 segundos e mostra um aviso na tela; a ação acontece 1 minuto depois. Quem estiver usando perde o que não salvou.`,
    pedir: (comando: Comando) =>
      comando.confirmacao ? setConfirmando(comando) : envio.mutate(comando),
    cancelar: () => setConfirmando(null),
    // recebe o comando: no iOS o alerta fecha (e limpa o estado) antes do toque
    confirmar: (comando: Comando) => {
      setConfirmando(null)
      envio.mutate(comando)
    },
  }
}

export { type TipoComando, useComandos }
