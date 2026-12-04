'use client'

import { LogOut, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'

import type { auth } from '@/auth'
import { authClient } from '@/auth/client'

import { Button } from './ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'

type ProfileProps = {
  user: typeof auth.$Infer.Session.user | null
}

const Profile = ({ user }: ProfileProps) => {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const router = useRouter()

  const handleSignOut = async () => {
    setIsSigningOut(true)

    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          toast.success('Sessão encerrada com sucesso!')
          router.refresh()
        },
        onError: () => {
          toast.error('Erro ao encerrar sessão. Tente novamente.')
          setIsSigningOut(false)
        },
      },
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>{user?.name}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled>{user?.email}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/conta">
            <ShieldCheck className="size-4" />
            Segurança da conta
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleSignOut} disabled={isSigningOut}>
          <LogOut className="size-4" />
          Encerrar sessão
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export { Profile }
