'use client'

import type { ColumnDef } from '@tanstack/react-table'
import Link from 'next/link'

import type { DataTableFeatures } from '@/components/data-table'
import { Badge } from '@/components/ui/badge'
import type { Evento } from '@/hooks/use-eventos'
import { formatarTempoRelativo } from '@/lib/formatar'

const nomes: Record<string, string> = {
  'dispositivo-cadastrado': 'Cadastrado',
  'dispositivo-removido': 'Removido',
  'comando-enviado': 'Comando',
  'agente-atualizado': 'Agente atualizado',
}

const comandos: Record<string, string> = {
  desligar: 'Desligar',
  reiniciar: 'Reiniciar',
  atualizar: 'Atualizar agente',
  'reiniciar-agente': 'Reiniciar agente',
}

const columns: ColumnDef<DataTableFeatures, Evento>[] = [
  {
    id: 'createdAt',
    accessorKey: 'createdAt',
    header: 'Quando',
    cell: ({ row }) => (
      <span title={new Date(row.original.createdAt).toLocaleString('pt-BR')}>
        {formatarTempoRelativo(row.original.createdAt)}
      </span>
    ),
  },
  {
    id: 'tipo',
    accessorKey: 'tipo',
    header: 'Evento',
    cell: ({ row }) => (
      <Badge
        variant={
          row.original.tipo === 'dispositivo-removido'
            ? 'destructive'
            : 'secondary'
        }
      >
        {nomes[row.original.tipo] ?? row.original.tipo}
      </Badge>
    ),
  },
  {
    id: 'dispositivoNome',
    accessorKey: 'dispositivoNome',
    header: 'Dispositivo',
    // removido (ou lote de comandos) não tem página para abrir
    cell: ({ row }) =>
      row.original.dispositivoId ? (
        <Link
          href={`/dispositivo/${row.original.dispositivoId}`}
          className="font-medium hover:underline"
        >
          {row.original.dispositivoNome}
        </Link>
      ) : (
        row.original.dispositivoNome
      ),
  },
  {
    id: 'detalhe',
    accessorKey: 'detalhe',
    header: 'Detalhe',
    cell: ({ row }) =>
      row.original.tipo === 'comando-enviado'
        ? (comandos[row.original.detalhe] ?? row.original.detalhe)
        : row.original.detalhe || '—',
  },
  {
    id: 'usuarioNome',
    accessorKey: 'usuarioNome',
    header: 'Quem',
    // nulo = veio do agente (cadastro, atualização)
    cell: ({ row }) => row.original.usuarioNome || 'Agente',
  },
]

export { columns }
