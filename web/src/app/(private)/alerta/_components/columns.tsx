'use client'

import type { ColumnDef } from '@tanstack/react-table'
import Link from 'next/link'

import type { DataTableFeatures } from '@/components/data-table'
import { Badge } from '@/components/ui/badge'
import type { Alerta } from '@/hooks/use-alertas'
import {
  formatarPorcentagem,
  formatarTemperatura,
  formatarTempoRelativo,
} from '@/lib/formatar'

const nomes: Record<string, string> = {
  offline: 'Offline',
  cpu: 'CPU',
  memoria: 'Memória',
  disco: 'Disco',
  temperatura: 'Temperatura',
}

const columns: ColumnDef<DataTableFeatures, Alerta>[] = [
  {
    id: 'dispositivoNome',
    accessorKey: 'dispositivoNome',
    header: 'Dispositivo',
    cell: ({ row }) => (
      <Link
        href={`/dispositivo/${row.original.dispositivoId}`}
        className="font-medium hover:underline"
      >
        {row.original.dispositivoNome}
      </Link>
    ),
  },
  {
    id: 'tipo',
    accessorKey: 'tipo',
    header: 'Alerta',
    cell: ({ row }) =>
      [nomes[row.original.tipo] ?? row.original.tipo, row.original.alvo]
        .filter(Boolean)
        .join(' '),
  },
  {
    id: 'valor',
    accessorKey: 'valor',
    header: 'Valor',
    cell: ({ row }) => {
      if (row.original.tipo === 'offline') return '—'
      if (row.original.tipo === 'temperatura') {
        return formatarTemperatura(row.original.valor)
      }
      return formatarPorcentagem(row.original.valor)
    },
  },
  {
    id: 'iniciadoEm',
    accessorKey: 'iniciadoEm',
    header: 'Início',
    cell: ({ row }) => (
      <span title={new Date(row.original.iniciadoEm).toLocaleString('pt-BR')}>
        {formatarTempoRelativo(row.original.iniciadoEm)}
      </span>
    ),
  },
  {
    id: 'status',
    accessorKey: 'resolvidoEm',
    header: 'Status',
    cell: ({ row }) =>
      row.original.resolvidoEm ? (
        <Badge variant="secondary">
          Resolvido {formatarTempoRelativo(row.original.resolvidoEm)}
        </Badge>
      ) : (
        <Badge variant="destructive">Ativo</Badge>
      ),
  },
]

export { columns }
