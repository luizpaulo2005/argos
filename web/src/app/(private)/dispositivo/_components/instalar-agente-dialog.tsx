'use client'

import { Copy, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { useDispositivos } from '@/hooks/use-dispositivos'

// vai parar num comando de terminal: só IP ou nome (letras, números, . e -)
const enderecoValido = /^[a-zA-Z0-9.-]+$/

// troca o host da api nos comandos, mantendo protocolo e porta
const trocarServidor = (
  comando: string,
  servidor: string,
  endereco: string,
) => {
  const novo = new URL(servidor)
  novo.hostname = endereco
  return comando.replaceAll(servidor, novo.origin)
}

type ComandoProps = {
  titulo: string
  comando: string
}

const Comando = ({ titulo, comando }: ComandoProps) => {
  const copiar = async () => {
    await navigator.clipboard.writeText(comando)
    toast.success('Comando copiado!')
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{titulo}</p>
      <div className="flex items-start gap-2">
        <code className="bg-muted flex-1 rounded-md p-3 font-mono text-xs break-all">
          {comando}
        </code>
        <Button
          size="icon"
          variant="outline"
          onClick={copiar}
          aria-label="Copiar comando"
        >
          <Copy className="size-4" />
        </Button>
      </div>
    </div>
  )
}

type InstalarAgenteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const InstalarAgenteDialog = ({
  open,
  onOpenChange,
}: InstalarAgenteDialogProps) => {
  const { comandoInstalacao } = useDispositivos()
  const { data, isLoading } = comandoInstalacao(open)
  // nulo = ainda não editado: usa o host aberto no navegador (ex: IP da VPN)
  const [endereco, setEndereco] = useState<string | null>(null)

  const hostPadrao = data ? new URL(data.servidor).hostname : ''
  const hostNavegador =
    typeof window === 'undefined' ? '' : window.location.hostname
  const valor = endereco ?? (hostNavegador !== hostPadrao ? hostNavegador : '')
  const usarOutro = !!data && enderecoValido.test(valor) && valor !== hostPadrao

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Adicionar dispositivo</DialogTitle>
          <DialogDescription>
            Execute o comando no dispositivo como administrador. Ele baixa o
            agente da api, se cadastra sozinho e aparece na lista em até 30
            segundos. Depois disso, o agente se atualiza sozinho. O comando vale
            por 1 hora; depois, abra esta janela de novo.
          </DialogDescription>
        </DialogHeader>

        {isLoading && <Loader2 className="mx-auto size-6 animate-spin" />}

        {data && (
          <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1">
            <Comando titulo="Linux e macOS" comando={data.linux} />
            <Comando
              titulo="Windows (PowerShell como administrador)"
              comando={data.windows}
            />

            <Separator />

            <div className="space-y-2">
              <Label htmlFor="endereco-servidor">
                Instalar pela VPN ou outro endereço
              </Label>
              <p className="text-muted-foreground text-xs">
                Para notebooks pessoais e acessos remotos (Tailscale). O agente
                passa a usar este endereço para sempre; marque o dispositivo
                como pessoal depois de instalar. Precisa da CA do Caddy
                instalada.
              </p>
              <Input
                id="endereco-servidor"
                placeholder="Ex: 100.64.0.10"
                value={valor}
                onChange={(evento) => setEndereco(evento.target.value.trim())}
              />
              {valor && !enderecoValido.test(valor) && (
                <span className="text-destructive text-sm">
                  Use só o IP ou o nome do servidor, sem https:// nem porta.
                </span>
              )}
            </div>

            {usarOutro && (
              <>
                <Comando
                  titulo={`Linux e macOS (${valor})`}
                  comando={trocarServidor(data.linux, data.servidor, valor)}
                />
                <Comando
                  titulo={`Windows (${valor})`}
                  comando={trocarServidor(data.windows, data.servidor, valor)}
                />
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export { InstalarAgenteDialog }
