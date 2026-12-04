'use client'

import { Loader2 } from 'lucide-react'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { type TipoEvento, useEventos } from '@/hooks/use-eventos'
import { usePermissao } from '@/hooks/use-permissao'

const textos: Record<string, { titulo: string; descricao: string }> = {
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

const EventosTelegram = () => {
  const { regras, updateRegra } = useEventos()
  const { ehAdmin } = usePermissao()
  const { data = [], isLoading } = regras()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Eventos no Telegram</CardTitle>
        <CardDescription>
          Escolha quais eventos são avisados. A aba Eventos guarda todos,
          avisados ou não.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <Loader2 className="size-5 animate-spin" />}
        {data.map((regra) => {
          const id = `evento-${regra.tipo}`
          return (
            <div key={regra.tipo} className="flex items-start gap-3">
              <Checkbox
                id={id}
                className="mt-0.5"
                checked={regra.ativo}
                disabled={!ehAdmin || updateRegra.isPending}
                onCheckedChange={(marcado) =>
                  updateRegra.mutate({
                    tipo: regra.tipo as TipoEvento,
                    ativo: marcado === true,
                  })
                }
              />
              <div>
                <Label htmlFor={id}>
                  {textos[regra.tipo]?.titulo ?? regra.tipo}
                </Label>
                <p className="text-muted-foreground text-xs">
                  {textos[regra.tipo]?.descricao}
                </p>
              </div>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}

export { EventosTelegram }
