'use client'

import { Loader2, Power, RefreshCw, RotateCcw, RotateCw } from 'lucide-react'
import { useState } from 'react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { type TipoComando, useDispositivos } from '@/hooks/use-dispositivos'

type ComandosProps = {
  dispositivo: {
    id: string
    nome: string
    online: boolean
    versaoAgente: string
    pessoal: boolean
  }
}

// mesmas versões mínimas da api (versaoMinima em enviar-comando.go)
const VERSAO_MINIMA: Record<TipoComando, string> = {
  desligar: '0.5.0',
  reiniciar: '0.5.0',
  atualizar: '0.5.0',
  'reiniciar-agente': '0.6.0',
}

// compara "x.y.z" número a número ("0.10.0" >= "0.5.0")
const versaoAtende = (versao: string, minima: string) => {
  const partes = versao.split('.').map(Number)
  const partesMinima = minima.split('.').map(Number)
  for (const [indice, minimo] of partesMinima.entries()) {
    const atual = partes[indice] || 0
    if (atual !== minimo) return atual > minimo
  }
  return true
}

const confirmacoes: Record<
  'desligar' | 'reiniciar',
  { titulo: string; acao: string }
> = {
  desligar: { titulo: 'Desligar dispositivo', acao: 'Desligar' },
  reiniciar: { titulo: 'Reiniciar dispositivo', acao: 'Reiniciar' },
}

const Comandos = ({ dispositivo }: ComandosProps) => {
  const [confirmar, setConfirmar] = useState<'desligar' | 'reiniciar' | null>(
    null,
  )
  const { comando } = useDispositivos()

  const enviar = async (tipo: TipoComando) => {
    try {
      await comando.mutateAsync({ id: dispositivo.id, tipo })
    } catch {
      // o erro já vira toast no hook
    }
    setConfirmar(null)
  }

  // agente antigo ignora comandos; chega à versão nova sozinho em até 1h
  const suporta = (tipo: TipoComando) =>
    versaoAtende(dispositivo.versaoAgente, VERSAO_MINIMA[tipo])

  if (!suporta('atualizar')) {
    return (
      <p className="text-muted-foreground text-xs">
        Agente {dispositivo.versaoAgente} não recebe comandos; atualiza sozinho
        em até 1h.
      </p>
    )
  }

  // offline: o agente não buscaria o comando (expira em 5 min)
  const desabilitado = !dispositivo.online || comando.isPending

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => enviar('atualizar')}
        disabled={desabilitado}
      >
        <RefreshCw className="size-4" />
        Atualizar agente
      </Button>
      {suporta('reiniciar-agente') && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => enviar('reiniciar-agente')}
          disabled={desabilitado}
        >
          <RotateCcw className="size-4" />
          Reiniciar agente
        </Button>
      )}
      {/* aparelho pessoal: o painel não desliga nem reinicia a máquina de alguém */}
      {!dispositivo.pessoal && (
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmar('reiniciar')}
            disabled={desabilitado}
          >
            <RotateCw className="size-4" />
            Reiniciar
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmar('desligar')}
            disabled={desabilitado}
          >
            <Power className="size-4" />
            Desligar
          </Button>
        </>
      )}

      <AlertDialog
        open={confirmar !== null}
        onOpenChange={(open) => !open && setConfirmar(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmar && confirmacoes[confirmar].titulo}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {dispositivo.nome} recebe o comando em até 30 segundos e mostra
              um aviso na tela; a ação acontece 1 minuto depois. Quem estiver
              usando perde o que não salvou.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirmar && enviar(confirmar)}
              variant="destructive"
            >
              {comando.isPending && (
                <Loader2 className="mr-2 size-4 animate-spin" />
              )}
              {confirmar && confirmacoes[confirmar].acao}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export { Comandos }
