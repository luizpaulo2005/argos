'use client'

import { Eye, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Dispositivo } from '@/hooks/use-dispositivos'

type DispositivoActionsProps = {
  dispositivo: Dispositivo
  onRename: (dispositivo: Dispositivo) => void
  onDelete: (dispositivoId: string) => void
}

const DispositivoActions = ({
  dispositivo,
  onRename,
  onDelete,
}: DispositivoActionsProps) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="size-8 p-0">
          <span className="sr-only">Abrir menu</span>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Ações</DropdownMenuLabel>
        <DropdownMenuItem
          onClick={() => navigator.clipboard.writeText(dispositivo.ip)}
        >
          Copiar IP
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={`/dispositivo/${dispositivo.id}`}>
            <Eye className="mr-2 size-4" />
            Ver detalhes
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onRename(dispositivo)}>
          <Pencil className="mr-2 size-4" />
          Renomear
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => onDelete(dispositivo.id)}
          variant="destructive"
        >
          <Trash2 className="mr-2 size-4" />
          Remover
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export { DispositivoActions }
