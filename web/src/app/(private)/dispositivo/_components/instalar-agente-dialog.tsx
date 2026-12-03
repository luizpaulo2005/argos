'use client'

import { Copy, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useDispositivos } from '@/hooks/use-dispositivos'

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Adicionar dispositivo</DialogTitle>
          <DialogDescription>
            Copie o binário do agente para o dispositivo, na mesma pasta onde
            vai rodar o comando, e execute como administrador. Ele se cadastra
            sozinho e aparece na lista em até 30 segundos.
          </DialogDescription>
        </DialogHeader>

        {isLoading && <Loader2 className="mx-auto size-6 animate-spin" />}

        {data && (
          <div className="space-y-4">
            <Comando titulo="Linux e macOS" comando={data.linux} />
            <Comando
              titulo="Windows (PowerShell como administrador)"
              comando={data.windows}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export { InstalarAgenteDialog }
