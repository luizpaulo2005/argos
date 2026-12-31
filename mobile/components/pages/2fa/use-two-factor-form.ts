import { zodResolver } from '@hookform/resolvers/zod'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { authClient } from '@/auth'
import { mensagemErroLogin } from '@/lib/erro-login'

const twoFactorSchema = z.object({
  codigo: z.string().trim().min(1, { error: 'Código é obrigatório' }),
  confiar: z.boolean(),
})

type TwoFactorFormData = z.infer<typeof twoFactorSchema>

const useTwoFactorForm = () => {
  // código do app autenticador (6 dígitos) ou um dos códigos de backup
  const [backup, setBackup] = useState(false)
  const form = useForm<TwoFactorFormData>({
    resolver: zodResolver(twoFactorSchema),
    defaultValues: { codigo: '', confiar: false },
  })

  // o cookie two_factor nasce no login com a senha certa e dura 10 minutos: sem
  // ele (ex.: link argos://2fa) o servidor recusa qualquer código
  useEffect(() => {
    const conferirLogin = async () => {
      const cookie = await authClient.getCookie()
      if (!cookie.includes('.two_factor=')) router.dismissTo('/sign-in')
    }
    conferirLogin()
  }, [])

  const verificar = async ({ codigo, confiar }: TwoFactorFormData) => {
    const dados = { code: codigo, trustDevice: confiar }
    const { error } = backup
      ? await authClient.twoFactor.verifyBackupCode(dados)
      : await authClient.twoFactor.verifyTotp(dados)
    return error
  }

  // deu certo: a sessão muda e o layout troca de tela
  const handleVerificar = async (dados: TwoFactorFormData) => {
    const error = await verificar(dados).catch(() => ({ status: 0 }))

    if (error) {
      form.setError('root', {
        message: mensagemErroLogin(
          error.status,
          'Código inválido ou expirado.',
        ),
      })
    }
  }

  const alternarBackup = () => {
    setBackup(!backup)
    form.resetField('codigo')
    form.clearErrors()
  }

  // sem ...form: o useForm devolve sempre o mesmo objeto, e o React Compiler
  // guardaria a primeira cópia, com o formState congelado (erros sumiam)
  return {
    control: form.control,
    formState: form.formState,
    backup,
    alternarBackup,
    onSubmit: form.handleSubmit(handleVerificar),
  }
}

export { useTwoFactorForm }
