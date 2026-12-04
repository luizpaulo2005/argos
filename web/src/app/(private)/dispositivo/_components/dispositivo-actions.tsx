'use client'

import {
  Building2,
  Eye,
  MoreHorizontal,
  Pencil,
  Trash2,
  User,
} from 'lucide-react'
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
import { type Dispositivo, useDispositivos } from '@/hooks/use-dispositivos'
import { usePermissao } from '@/hooks/use-permissao'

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
  const { setPessoal } = useDispositivos()
  const { ehAdmin } = usePermissao()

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
        {/* alterar o dispositivo: só admin */}
        {ehAdmin && (
          <>
            <DropdownMenuItem onClick={() => onRename(dispositivo)}>
              <Pencil className="mr-2 size-4" />
              Renomear
            </DropdownMenuItem>
            {/* pessoal: sem desligar/reiniciar pelo painel e sem alerta de offline */}
            <DropdownMenuItem
              onClick={() =>
                setPessoal.mutate({
                  id: dispositivo.id,
                  pessoal: !dispositivo.pessoal,
                })
              }
            >
              {dispositivo.pessoal ? (
                <Building2 className="mr-2 size-4" />
              ) : (
                <User className="mr-2 size-4" />
              )}
              {dispositivo.pessoal
                ? 'Marcar como da empresa'
                : 'Marcar como pessoal'}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onDelete(dispositivo.id)}
              variant="destructive"
            >
              <Trash2 className="mr-2 size-4" />
              Remover
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export { DispositivoActions }
