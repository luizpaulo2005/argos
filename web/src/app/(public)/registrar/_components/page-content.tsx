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

const registerSchema = z.object({
  name: z.string().nonempty({ error: 'Nome é obrigatório' }),
  email: z
    .email({ error: 'E-mail inválido' })
    .nonempty({ error: 'E-mail é obrigatório' }),
  password: z
    .string()
    .nonempty({ error: 'Senha é obrigatória' })
    .min(8, { error: 'Senha deve ter no mínimo 8 caracteres' }),
})

type RegisterFormData = z.infer<typeof registerSchema>

const PageContent = () => {
  const { push, refresh } = useRouter()
  const {
    handleSubmit,
    formState: { errors, isSubmitting },
    register,
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  })

  const handleRegister = async (data: RegisterFormData) => {
    try {
      const { error } = await authClient.signUp.email(data)

      if (error) {
        console.error('Erro ao registrar:', error)
        toast.error(error.message || 'Não foi possível concluir o cadastro.')
        return
      }

      // sem aprovação: o cadastro já é controlado pelo ALLOW_REGISTRATION
      toast.success('Cadastro realizado com sucesso!')
      push('/')
      refresh()
    } catch (error) {
      console.error('Erro ao registrar:', error)
      toast.error('Ocorreu um erro ao registrar. Por favor, tente novamente.')
    }
  }

  return (
    <form
      onSubmit={handleSubmit(handleRegister)}
      className="bg-background w-full max-w-sm space-y-2 rounded-md p-4"
    >
      <p className="text-md font-semibold">
        Preencha os dados abaixo para solicitar acesso.
      </p>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Nome</Label>
          <Input
            id="name"
            placeholder="Digite seu nome"
            {...register('name')}
            disabled={isSubmitting}
          />
          {errors.name && (
            <span className="text-destructive text-sm">
              {errors.name.message}
            </span>
          )}
        </div>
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
        <Button
          type="button"
          className="flex-1"
          disabled={isSubmitting}
          variant="secondary"
          asChild
        >
          <Link href="/login">Voltar</Link>
        </Button>
        <Button type="submit" className="flex-1" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          Registrar
        </Button>
      </div>
    </form>
  )
}

export { PageContent }
