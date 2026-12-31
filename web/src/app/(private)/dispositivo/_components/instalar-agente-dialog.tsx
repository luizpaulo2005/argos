'use client'

import { Copy, Loader2, TriangleAlert } from 'lucide-react'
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

// troca o host da api, mantendo protocolo e porta
const trocarHost = (servidor: string, endereco: string) => {
  const novo = new URL(servidor)
  novo.hostname = endereco
  return novo.origin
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

type ComandosProps = {
  servidor: string
  linux: string
  windows: string
  // identifica o endereço quando não é o padrão
  sufixo?: string
}

// mesma regra do agente (enderecoServidor em cmd/agente/servidor.go): https, ou
// http só na própria máquina
const Comandos = ({ servidor, linux, windows, sufixo }: ComandosProps) => {
  const { protocol, hostname } = new URL(servidor)
  const local = hostname === 'localhost' || hostname === '127.0.0.1'

  if (protocol !== 'https:' && !local) {
    return (
      <div
        role="alert"
        className="border-destructive/50 flex gap-3 rounded-md border p-3 text-sm"
      >
        <TriangleAlert className="text-destructive size-4 shrink-0 translate-y-0.5" />
        <div className="min-w-0 space-y-2">
          <p className="font-medium">Este endereço não aceita instalação</p>
          <p className="text-muted-foreground">
            O agente só se conecta por <strong>https</strong>. Por{' '}
            <span className="font-mono break-all">{servidor}</span>, o token do
            dispositivo passaria pela rede sem proteção.
          </p>
          <p className="text-muted-foreground">
            Abra o painel pelo endereço https ou configure o{' '}
            <span className="font-mono">API_PUBLIC_URL</span> da api com https.
          </p>
        </div>
      </div>
    )
  }

  return (
    <>
      {local && (
        <p className="text-muted-foreground text-sm">
          Este comando só funciona nesta máquina. Para outro dispositivo, use um
          endereço https.
        </p>
      )}
      <Comando
        titulo={sufixo ? `Linux e macOS (${sufixo})` : 'Linux e macOS'}
        comando={linux}
      />
      <Comando
        titulo={
          sufixo
            ? `Windows (${sufixo})`
            : 'Windows (PowerShell como administrador)'
        }
        comando={windows}
      />
    </>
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
  const outroServidor =
    data && enderecoValido.test(valor) && valor !== hostPadrao
      ? trocarHost(data.servidor, valor)
      : null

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
            <Comandos
              servidor={data.servidor}
              linux={data.linux}
              windows={data.windows}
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

            {outroServidor && (
              <Comandos
                servidor={outroServidor}
                linux={data.linux.replaceAll(data.servidor, outroServidor)}
                windows={data.windows.replaceAll(data.servidor, outroServidor)}
                sufixo={valor}
              />
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export { InstalarAgenteDialog }
