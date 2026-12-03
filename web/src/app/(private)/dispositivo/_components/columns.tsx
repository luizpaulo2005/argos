'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { ArrowUpDown } from 'lucide-react'
import Link from 'next/link'

import type { DataTableFeatures } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import type { Dispositivo } from '@/hooks/use-dispositivos'
import {
  formatarBytes,
  formatarPorcentagem,
  formatarTemperatura,
  formatarTempoRelativo,
} from '@/lib/formatar'

import { DispositivoActions } from './dispositivo-actions'
import {
  DispositivoPessoalBadge,
  DispositivoStatusBadge,
} from './dispositivo-badges'

type ColumnsProps = {
  onRename: (dispositivo: Dispositivo) => void
  onDelete: (dispositivoId: string) => void
}

const createColumns = ({
  onRename,
  onDelete,
}: ColumnsProps): ColumnDef<DataTableFeatures, Dispositivo>[] => [
  {
    id: 'nome',
    accessorKey: 'nome',
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        className="pl-0!"
      >
        Dispositivo
        <ArrowUpDown className="ml-2 size-4" />
      </Button>
    ),
    cell: ({ row }) => (
      <div>
        <div className="flex items-center gap-2">
          <Link
            href={`/dispositivo/${row.original.id}`}
            className="font-medium hover:underline"
          >
            {row.original.nome}
          </Link>
          {row.original.pessoal && <DispositivoPessoalBadge />}
        </div>
        {/* renomeado no painel: o hostname ainda ajuda a achar a máquina */}
        {row.original.nome !== row.original.hostname && (
          <p className="text-muted-foreground font-mono text-xs">
            {row.original.hostname}
          </p>
        )}
      </div>
    ),
  },
  {
    id: 'plataforma',
    accessorKey: 'plataforma',
    header: 'Sistema',
    cell: ({ row }) => row.original.plataforma || row.original.sistema,
  },
  {
    id: 'ip',
    accessorKey: 'ip',
    header: 'IP',
    cell: ({ row }) => (
      <span className="font-mono text-sm">{row.original.ip || '—'}</span>
    ),
  },
  {
    id: 'cpuUso',
    accessorKey: 'cpuUso',
    header: ({ column }) => (
      <Button
        variant="ghost"
        onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        className="pl-0!"
      >
        CPU
        <ArrowUpDown className="ml-2 size-4" />
      </Button>
    ),
    // offline: o último valor está velho, melhor não exibir
    cell: ({ row }) =>
      row.original.online ? formatarPorcentagem(row.original.cpuUso) : '—',
  },
  {
    id: 'memoria',
    accessorKey: 'memoriaUsada',
    header: 'Memória',
    cell: ({ row }) =>
      row.original.online
        ? `${formatarBytes(row.original.memoriaUsada)} / ${formatarBytes(row.original.memoriaTotal)}`
        : '—',
  },
  {
    id: 'temperaturaCpu',
    accessorKey: 'temperaturaCpu',
    header: 'Temp.',
    cell: ({ row }) =>
      row.original.online
        ? formatarTemperatura(row.original.temperaturaCpu)
        : '—',
  },
  {
    id: 'bateria',
    header: 'Bateria',
    cell: ({ row }) => {
      const bateria = row.original.bateria
      if (!row.original.online || !bateria) return '—'
      // ⚡ = carregando
      return `${formatarPorcentagem(bateria.carga)}${bateria.carregando ? ' ⚡' : ''}`
    },
  },
  {
    id: 'versaoAgente',
    accessorKey: 'versaoAgente',
    header: 'Agente',
    cell: ({ row }) => (
      <span className="font-mono text-sm">{row.original.versaoAgente}</span>
    ),
  },
  {
    id: 'ultimoContato',
    accessorKey: 'ultimoContato',
    header: 'Último contato',
    cell: ({ row }) => formatarTempoRelativo(row.original.ultimoContato),
  },
  {
    id: 'status',
    accessorKey: 'online',
    header: 'Status',
    cell: ({ row }) => <DispositivoStatusBadge online={row.original.online} />,
  },
  {
    id: 'actions',
    header: () => <div className="text-right">Ações</div>,
    cell: ({ row }) => (
      <div className="flex justify-end">
        <DispositivoActions
          dispositivo={row.original}
          onRename={onRename}
          onDelete={onDelete}
        />
      </div>
    ),
  },
]

export { createColumns }
