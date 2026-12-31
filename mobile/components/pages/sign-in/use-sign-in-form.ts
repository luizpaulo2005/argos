import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { authClient } from '@/auth'
import { mensagemErroLogin, SEM_CONEXAO } from '@/lib/erro-login'

const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email({ error: 'E-mail inválido' })),
  senha: z.string().min(8, { error: 'Senha deve ter no mínimo 8 caracteres' }),
})

type SignInFormData = z.infer<typeof signInSchema>

const useSignInForm = () => {
  const form = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', senha: '' },
  })
  // o layout abre o login sem esperar o servidor: erro na sessão aqui é
  // servidor fora de alcance
  const { error: erroSessao } = authClient.useSession()
  const semServidor = !!erroSessao
  const { setError, clearErrors } = form

  useEffect(() => {
    if (semServidor) setError('root', { message: SEM_CONEXAO })
    else clearErrors('root')
  }, [semServidor, setError, clearErrors])

  // deu certo: a sessão muda e o layout troca de tela (ou o plugin abre /2fa)
  const handleSignIn = async ({ email, senha }: SignInFormData) => {
    const { error } = await authClient.signIn
      .email({ email, password: senha })
      .catch(() => ({ error: { status: 0 } }))

    if (error) {
      setError('root', {
        message: mensagemErroLogin(error.status, 'E-mail ou senha inválidos.'),
      })
    }
  }

  // sem ...form: o useForm devolve sempre o mesmo objeto, e o React Compiler
  // guardaria a primeira cópia, com o formState congelado (erros sumiam)
  return {
    control: form.control,
    formState: form.formState,
    onSubmit: form.handleSubmit(handleSignIn),
  }
}

export { useSignInForm }
