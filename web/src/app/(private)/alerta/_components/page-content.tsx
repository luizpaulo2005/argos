'use client'

import { useState } from 'react'

import { DataTable } from '@/components/data-table'
import { LoadingState } from '@/components/loading-state'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useAlertas } from '@/hooks/use-alertas'

import { columns } from './columns'
import { EventosTelegram } from './eventos-telegram'
import { Regras } from './regras'

const PageContent = () => {
  const [somenteAtivos, setSomenteAtivos] = useState(true)

  const { list } = useAlertas()
  const { data: alertas = [], error, isLoading } = list(somenteAtivos)

  if (isLoading) {
    return <LoadingState message="Carregando alertas..." />
  }

  if (error) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold">Erro ao carregar alertas</h2>
          <p className="text-muted-foreground mt-2">{error.message}</p>
        </div>
      </div>
    )
  }

  return (
    <main className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Alertas</h1>
        <p className="text-muted-foreground">
          Avaliados pela api a cada 30 segundos.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={alertas}
        searchPlaceholder="Buscar por dispositivo ou alerta..."
        searchFields={['dispositivoNome', 'tipo', 'alvo']}
      >
        <ToggleGroup
          type="single"
          variant="outline"
          value={somenteAtivos ? 'ativos' : 'todos'}
          onValueChange={(valor) =>
            valor && setSomenteAtivos(valor === 'ativos')}
        >
          <ToggleGroupItem value="ativos" className="px-3">
            Ativos
          </ToggleGroupItem>
          <ToggleGroupItem value="todos" className="px-3">
            Histórico
          </ToggleGroupItem>
        </ToggleGroup>
      </DataTable>

      <Regras />
      <EventosTelegram />
    </main>
  )
}

export { PageContent }
