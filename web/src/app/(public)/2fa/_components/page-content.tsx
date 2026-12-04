'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { authClient } from '@/auth/client'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const codigoSchema = z.object({
  codigo: z.string().trim().nonempty({ error: 'Código é obrigatório' }),
  confiar: z.boolean(),
})

type CodigoFormData = z.infer<typeof codigoSchema>

const PageContent = () => {
  const { push, refresh } = useRouter()
  // código do app autenticador (6 dígitos) ou um dos códigos de backup
  const [backup, setBackup] = useState(false)
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    register,
  } = useForm<CodigoFormData>({
    resolver: zodResolver(codigoSchema),
    defaultValues: { codigo: '', confiar: false },
  })

  const handleVerificar = async ({ codigo, confiar }: CodigoFormData) => {
    const { error } = backup
      ? await authClient.twoFactor.verifyBackupCode({
          code: codigo,
          trustDevice: confiar,
        })
      : await authClient.twoFactor.verifyTotp({
          code: codigo,
          trustDevice: confiar,
        })

    if (error) {
      toast.error('Código inválido ou expirado. Tente novamente.')
      return
    }

    toast.success('Login realizado com sucesso!')
    push('/')
    refresh()
  }

  return (
    <form
      onSubmit={handleSubmit(handleVerificar)}
      className="bg-background w-full max-w-sm space-y-4 rounded-md p-4"
    >
      <p className="text-md font-semibold">
        {backup
          ? 'Digite um dos seus códigos de backup.'
          : 'Digite o código de 6 dígitos do seu app autenticador.'}
      </p>

      <div className="space-y-2">
        <Label htmlFor="codigo">Código</Label>
        <Input
          id="codigo"
          autoComplete="one-time-code"
          inputMode={backup ? 'text' : 'numeric'}
          autoFocus
          {...register('codigo')}
          disabled={isSubmitting}
        />
        {errors.codigo && (
          <span className="text-destructive text-sm">
            {errors.codigo.message}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Controller
          control={control}
          name="confiar"
          render={({ field }) => (
            <Checkbox
              id="confiar"
              checked={field.value}
              onCheckedChange={(marcado) => field.onChange(marcado === true)}
              disabled={isSubmitting}
            />
          )}
        />
        <Label htmlFor="confiar" className="text-sm font-normal">
          Confiar neste dispositivo por 30 dias
        </Label>
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          variant="secondary"
          className="flex-1"
          onClick={() => setBackup(!backup)}
          disabled={isSubmitting}
        >
          {backup ? 'Usar o app autenticador' : 'Usar código de backup'}
        </Button>
        <Button type="submit" className="flex-1" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          Verificar
        </Button>
      </div>
    </form>
  )
}

export { PageContent }
