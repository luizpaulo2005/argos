'use client'

import { ShieldCheck, ShieldOff } from 'lucide-react'

import { LoadingState } from '@/components/loading-state'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { usePermissao } from '@/hooks/use-permissao'
import { type Papel, useUsuarios } from '@/hooks/use-usuarios'

const PageContent = () => {
  const { ehAdmin, carregando, usuario: logado } = usePermissao()
  const { list, setRole } = useUsuarios()
  const { data: usuarios = [], error, isLoading } = list()

  if (carregando || isLoading) {
    return <LoadingState message="Carregando usuários..." />
  }

  // a api do better-auth também recusa: aqui só evita a tela de erro
  if (!ehAdmin || error) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold">Acesso restrito</h2>
          <p className="text-muted-foreground mt-2">
            {error?.message ?? 'Só administradores gerenciam usuários.'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <main className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Usuários</h1>
        <p className="text-muted-foreground">
          Administrador faz tudo; leitor só consulta. Precisa haver pelo menos
          um administrador.
        </p>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nome</TableHead>
            <TableHead>E-mail</TableHead>
            <TableHead>Duas etapas</TableHead>
            <TableHead className="w-48">Cargo</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {usuarios.map((usuario) => (
            <TableRow key={usuario.id}>
              <TableCell className="font-medium">
                {usuario.name}
                {usuario.id === logado?.id && (
                  <span className="text-muted-foreground ml-2 text-xs">
                    (você)
                  </span>
                )}
              </TableCell>
              <TableCell>{usuario.email}</TableCell>
              <TableCell>
                {'twoFactorEnabled' in usuario && usuario.twoFactorEnabled ? (
                  <Badge className="bg-emerald-600 text-white">
                    <ShieldCheck className="size-3" /> Ligada
                  </Badge>
                ) : (
                  <Badge variant="outline">
                    <ShieldOff className="size-3" /> Desligada
                  </Badge>
                )}
              </TableCell>
              <TableCell>
                <Select
                  value={usuario.role ?? 'leitor'}
                  onValueChange={(papel) =>
                    setRole.mutate({ userId: usuario.id, role: papel as Papel })
                  }
                  disabled={setRole.isPending}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Administrador</SelectItem>
                    <SelectItem value="leitor">Leitor</SelectItem>
                  </SelectContent>
                </Select>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </main>
  )
}

export { PageContent }
