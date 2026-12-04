'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { authClient } from '@/auth/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { env } from '@/lib/env'

const loginSchema = z.object({
  email: z
    .email({ error: 'E-mail inválido' })
    .nonempty({ error: 'E-mail é obrigatório' }),
  password: z
    .string()
    .nonempty({ error: 'Senha é obrigatória' })
    .min(8, { error: 'Senha deve ter no mínimo 8 caracteres' }),
})

type LoginFormData = z.infer<typeof loginSchema>

const PageContent = () => {
  const { push, refresh } = useRouter()
  const {
    handleSubmit,
    formState: { errors, isSubmitting },
    register,
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  const handleLogin = async (data: LoginFormData) => {
    try {
      const { data: resultado, error } = await authClient.signIn.email({
        email: data.email,
        password: data.password,
      })

      if (error) {
        console.error('Erro ao fazer login:', error)
        toast.error('E-mail ou senha inválidos. Por favor, tente novamente.')
        return
      }

      // verificação em duas etapas ligada: o plugin já está levando para /2fa
      if (
        resultado &&
        'twoFactorRedirect' in resultado &&
        resultado.twoFactorRedirect
      ) {
        return
      }

      toast.success('Login realizado com sucesso!')
      push('/')
      refresh()
    } catch (error) {
      console.error('Erro ao fazer login:', error)
      toast.error('Ocorreu um erro ao fazer login. Por favor, tente novamente.')
    }
  }

  return (
    <form
      onSubmit={handleSubmit(handleLogin)}
      className="bg-background w-full max-w-sm space-y-2 rounded-md p-4"
    >
      <p className="text-md font-semibold">
        Insira seu e-mail abaixo para fazer login na sua conta.
      </p>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            placeholder="Digite seu e-mail"
            {...register('email')}
            disabled={isSubmitting}
          />
          {errors.email && (
            <span className="text-destructive text-sm">
              {errors.email.message}
            </span>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Senha</Label>
          <Input
            id="password"
            type="password"
            placeholder="Digite sua senha"
            {...register('password')}
            disabled={isSubmitting}
          />
          {errors.password && (
            <span className="text-destructive text-sm">
              {errors.password.message}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center justify-baseline gap-2">
        {env.NEXT_PUBLIC_ALLOW_REGISTRATION && (
          <Button
            type="button"
            className="flex-1"
            disabled={isSubmitting}
            variant="secondary"
            asChild
          >
            <Link href="/registrar">Registrar</Link>
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          Fazer Login
        </Button>
      </div>
    </form>
  )
}

export { PageContent }
