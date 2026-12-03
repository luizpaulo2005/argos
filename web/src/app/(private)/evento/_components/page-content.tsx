'use client'

import { DataTable } from '@/components/data-table'
import { LoadingState } from '@/components/loading-state'
import { useEventos } from '@/hooks/use-eventos'

import { columns } from './columns'

const PageContent = () => {
  const { list } = useEventos()
  const { data: eventos = [], error, isLoading } = list()

  if (isLoading) {
    return <LoadingState message="Carregando eventos..." />
  }

  if (error) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold">Erro ao carregar eventos</h2>
          <p className="text-muted-foreground mt-2">{error.message}</p>
        </div>
      </div>
    )
  }

  return (
    <main className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Eventos</h1>
        <p className="text-muted-foreground">
          Cadastros, remoções, comandos e atualizações de agente. Os avisos no
          Telegram são configurados em Alertas.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={eventos}
        searchPlaceholder="Buscar por dispositivo, evento ou pessoa..."
        searchFields={['dispositivoNome', 'tipo', 'detalhe', 'usuarioNome']}
      />
    </main>
  )
}

export { PageContent }
