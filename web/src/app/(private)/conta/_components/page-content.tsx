'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Copy, Loader2, ShieldCheck, ShieldOff } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { authClient } from '@/auth/client'
import { LoadingState } from '@/components/loading-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { usePermissao } from '@/hooks/use-permissao'

const senhaSchema = z.object({
  senha: z.string().nonempty({ error: 'Senha é obrigatória' }),
})

const codigoSchema = z.object({
  codigo: z
    .string()
    .trim()
    .regex(/^\d{6}$/, { error: 'Use os 6 dígitos do app' }),
})

type SenhaFormData = z.infer<typeof senhaSchema>
type CodigoFormData = z.infer<typeof codigoSchema>

// cadastro em andamento: chave para o app e códigos de backup (só aparecem uma vez)
type Cadastro = { chave: string; uri: string; backup: string[] }

const copiar = async (texto: string) => {
  await navigator.clipboard.writeText(texto)
  toast.success('Copiado!')
}

const PageContent = () => {
  const { usuario, carregando, doisFatores, recarregar } = usePermissao()
  const [cadastro, setCadastro] = useState<Cadastro | null>(null)

  const formSenha = useForm<SenhaFormData>({
    resolver: zodResolver(senhaSchema),
    defaultValues: { senha: '' },
  })
  const formCodigo = useForm<CodigoFormData>({
    resolver: zodResolver(codigoSchema),
    defaultValues: { codigo: '' },
  })

  const handleSenha = async ({ senha }: SenhaFormData) => {
    if (doisFatores) {
      const { error } = await authClient.twoFactor.disable({ password: senha })
      if (error) {
        toast.error('Senha incorreta.')
        return
      }
      toast.success('Verificação em duas etapas desligada.')
      formSenha.reset()
      recarregar()
      return
    }

    const { data, error } = await authClient.twoFactor.enable({
      password: senha,
    })
    if (error || !data || !('totpURI' in data)) {
      toast.error('Senha incorreta.')
      return
    }
    setCadastro({
      chave: new URL(data.totpURI).searchParams.get('secret') ?? '',
      uri: data.totpURI,
      backup: data.backupCodes,
    })
    formSenha.reset()
  }

  // o 2FA só fica ativo depois do primeiro código certo do app
  const handleCodigo = async ({ codigo }: CodigoFormData) => {
    const { error } = await authClient.twoFactor.verifyTotp({ code: codigo })
    if (error) {
      toast.error('Código inválido. Confira o horário do celular e tente de novo.')
      return
    }
    toast.success('Verificação em duas etapas ligada!')
    setCadastro(null)
    formCodigo.reset()
    recarregar()
  }

  if (carregando) {
    return <LoadingState message="Carregando conta..." />
  }

  return (
    <main className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Segurança da conta</h1>
        <p className="text-muted-foreground">
          {usuario?.name} · {usuario?.email} ·{' '}
          {usuario?.role === 'admin' ? 'Administrador' : 'Leitor'}
        </p>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Verificação em duas etapas
            {doisFatores ? (
              <Badge className="bg-emerald-600 text-white">
                <ShieldCheck className="size-3" /> Ligada
              </Badge>
            ) : (
              <Badge variant="destructive">
                <ShieldOff className="size-3" /> Desligada
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            Depois da senha, o login pede um código do app autenticador (Google
            Authenticator, Authy, 1Password...). Obrigatória para abrir o
            terminal das máquinas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {!cadastro && (
            <form
              onSubmit={formSenha.handleSubmit(handleSenha)}
              className="flex items-end gap-2"
            >
              <div className="flex-1 space-y-2">
                <Label htmlFor="senha">
                  {doisFatores
                    ? 'Senha para desligar'
                    : 'Senha para ligar'}
                </Label>
                <Input
                  id="senha"
                  type="password"
                  autoComplete="current-password"
                  {...formSenha.register('senha')}
                  disabled={formSenha.formState.isSubmitting}
                />
              </div>
              <Button
                type="submit"
                variant={doisFatores ? 'destructive' : 'default'}
                disabled={formSenha.formState.isSubmitting}
              >
                {formSenha.formState.isSubmitting && (
                  <Loader2 className="animate-spin" />
                )}
                {doisFatores ? 'Desligar' : 'Ligar'}
              </Button>
            </form>
          )}

          {cadastro && (
            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-sm font-medium">
                  1. No app autenticador, adicione uma conta com esta chave
                </p>
                <div className="flex items-center gap-2">
                  <code className="bg-muted flex-1 rounded-md p-3 font-mono text-sm break-all">
                    {cadastro.chave}
                  </code>
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => copiar(cadastro.chave)}
                    aria-label="Copiar chave"
                  >
                    <Copy className="size-4" />
                  </Button>
                </div>
                <p className="text-muted-foreground text-xs">
                  No celular, dá para tocar em{' '}
                  <a href={cadastro.uri} className="underline">
                    abrir no app autenticador
                  </a>
                  .
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">
                  2. Guarde os códigos de backup (cada um vale uma vez, para
                  quando perder o celular)
                </p>
                <div className="bg-muted grid grid-cols-2 gap-2 rounded-md p-3 font-mono text-sm">
                  {cadastro.backup.map((codigo) => (
                    <span key={codigo}>{codigo}</span>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copiar(cadastro.backup.join('\n'))}
                >
                  <Copy className="size-4" />
                  Copiar códigos
                </Button>
              </div>

              <form
                onSubmit={formCodigo.handleSubmit(handleCodigo)}
                className="space-y-2"
              >
                <Label htmlFor="codigo">
                  3. Digite o código de 6 dígitos que o app mostra
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="codigo"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    {...formCodigo.register('codigo')}
                    disabled={formCodigo.formState.isSubmitting}
                  />
                  <Button
                    type="submit"
                    disabled={formCodigo.formState.isSubmitting}
                  >
                    {formCodigo.formState.isSubmitting && (
                      <Loader2 className="animate-spin" />
                    )}
                    Confirmar
                  </Button>
                </div>
                {formCodigo.formState.errors.codigo && (
                  <span className="text-destructive text-sm">
                    {formCodigo.formState.errors.codigo.message}
                  </span>
                )}
              </form>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  )
}

export { PageContent }
