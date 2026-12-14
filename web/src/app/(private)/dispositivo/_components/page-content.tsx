'use client'

import { Loader2, RefreshCw } from 'lucide-react'
import { useState } from 'react'

import { DataTable } from '@/components/data-table'
import { LoadingState } from '@/components/loading-state'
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
import { type Dispositivo, useDispositivos } from '@/hooks/use-dispositivos'
import { usePermissao } from '@/hooks/use-permissao'

import { createColumns } from './columns'
import { InstalarAgenteDialog } from './instalar-agente-dialog'
import { RenomearDispositivoDialog } from './renomear-dispositivo-dialog'

const PageContent = () => {
  const [instalarOpen, setInstalarOpen] = useState(false)
  const [dispositivoToRename, setDispositivoToRename] =
    useState<Dispositivo | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [dispositivoToDelete, setDispositivoToDelete] = useState<string | null>(
    null,
  )

  const { ehAdmin } = usePermissao()
  const {
    list,
    atualizarAgentes,
    remove: removeDispositivo,
  } = useDispositivos()
  const { data: dispositivos = [], error, isLoading } = list()

  const handleDelete = (dispositivoId: string) => {
    setDispositivoToDelete(dispositivoId)
    setDeleteDialogOpen(true)
  }

  const confirmDelete = async () => {
    if (dispositivoToDelete) {
      await removeDispositivo.mutateAsync(dispositivoToDelete)
      setDeleteDialogOpen(false)
      setDispositivoToDelete(null)
    }
  }

  const columns = createColumns({
    onRename: setDispositivoToRename,
    onDelete: handleDelete,
  })

  if (isLoading) {
    return <LoadingState message="Carregando dispositivos..." />
  }

  if (error) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold">Erro ao carregar dispositivos</h2>
          <p className="text-muted-foreground mt-2">{error.message}</p>
        </div>
      </div>
    )
  }

  return (
    <main className="p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Dispositivos</h1>
        <p className="text-muted-foreground">
          Dispositivos com o agente instalado. A lista atualiza a cada 30
          segundos.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={dispositivos}
        searchPlaceholder="Buscar por nome, hostname, IP ou sistema..."
        searchFields={['nome', 'hostname', 'ip', 'plataforma']}
        // o comando de instalação traz o token de cadastro: só admin
        onCreateNew={ehAdmin ? () => setInstalarOpen(true) : undefined}
        createLabel="Adicionar dispositivo"
      >
        {/* agentes já atualizados recebem 304 e não baixam nada */}
        {ehAdmin && (
          <Button
            variant="outline"
            onClick={() => atualizarAgentes.mutate()}
            disabled={atualizarAgentes.isPending}
          >
            {atualizarAgentes.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <RefreshCw className="size-4" />
            )}
            Atualizar agentes
          </Button>
        )}
      </DataTable>

      <InstalarAgenteDialog
        open={instalarOpen}
        onOpenChange={setInstalarOpen}
      />

      <RenomearDispositivoDialog
        dispositivo={dispositivoToRename}
        onOpenChange={(open) => !open && setDispositivoToRename(null)}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar remoção</AlertDialogTitle>
            <AlertDialogDescription>
              O dispositivo e todo o histórico de métricas serão apagados. Se o
              agente continuar instalado, ele passa a ser recusado pela api.
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} variant="destructive">
              {removeDispositivo.isPending && (
                <Loader2 className="mr-2 size-4 animate-spin" />
              )}
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}

export { PageContent }
