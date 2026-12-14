'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  type RegraAlerta,
  type TipoRegra,
  useAlertas,
} from '@/hooks/use-alertas'
import { usePermissao } from '@/hooks/use-permissao'

const regraSchema = z.object({
  limite: z
    .number({ error: 'Informe um número' })
    .min(0, { error: 'Mínimo 0' })
    .max(150, { error: 'Máximo 150' }),
  minutos: z
    .number({ error: 'Informe um número' })
    .int({ error: 'Use minutos inteiros' })
    .min(0, { error: 'Mínimo 0' })
    .max(1440, { error: 'Máximo 1440 (24h)' }),
  ativo: z.boolean(),
})

type RegraFormData = z.infer<typeof regraSchema>

// o que cada regra usa: offline não tem limite, disco não tem tempo
const textos: Record<
  string,
  {
    titulo: string
    descricao: string
    limite: boolean
    minutos: boolean
    unidade?: string
  }
> = {
  offline: {
    titulo: 'Offline',
    descricao: 'Agente sem enviar dados pelo tempo definido',
    limite: false,
    minutos: true,
  },
  cpu: {
    titulo: 'CPU',
    descricao: 'Uso acima do limite em todas as coletas do período',
    limite: true,
    minutos: true,
  },
  memoria: {
    titulo: 'Memória',
    descricao: 'Uso acima do limite em todas as coletas do período',
    limite: true,
    minutos: true,
  },
  disco: {
    titulo: 'Disco',
    descricao: 'Qualquer partição acima do limite na última coleta',
    limite: true,
    minutos: false,
  },
  temperatura: {
    titulo: 'Temperatura',
    descricao: 'CPU acima do limite em todas as coletas do período',
    limite: true,
    minutos: true,
    unidade: '°C',
  },
}

const RegraForm = ({ regra }: { regra: RegraAlerta }) => {
  const { updateRegra } = useAlertas()
  const { ehAdmin } = usePermissao()
  const texto = textos[regra.tipo]
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
    register,
  } = useForm<RegraFormData>({
    resolver: zodResolver(regraSchema),
    values: {
      limite: regra.limite,
      minutos: regra.minutos,
      ativo: regra.ativo,
    },
  })

  // o erro já vira toast no hook; ao salvar, a lista recarrega e o `values`
  // atualiza o formulário
  const handleSave = (dados: RegraFormData) =>
    updateRegra
      .mutateAsync({ tipo: regra.tipo as TipoRegra, dados })
      .catch(() => {})

  const id = (campo: string) => `${regra.tipo}-${campo}`

  return (
    <form
      onSubmit={handleSubmit(handleSave)}
      className="grid items-start gap-4 border-b py-4 last:border-0 md:grid-cols-[1fr_8rem_8rem_5rem_auto]"
    >
      <div>
        <p className="text-sm font-medium">{texto?.titulo ?? regra.tipo}</p>
        <p className="text-muted-foreground text-xs">{texto?.descricao}</p>
      </div>

      {/* campo que a regra não usa fica fora da tela; o valor atual segue no envio */}
      <div className="space-y-1">
        {texto?.limite && (
          <>
            <Label htmlFor={id('limite')} className="text-xs">
              Limite ({texto.unidade ?? '%'})
            </Label>
            <Input
              id={id('limite')}
              type="number"
              step="any"
              {...register('limite', { valueAsNumber: true })}
              disabled={isSubmitting}
            />
          </>
        )}
        {errors.limite && (
          <span className="text-destructive text-xs">
            {errors.limite.message}
          </span>
        )}
      </div>

      <div className="space-y-1">
        {texto?.minutos && (
          <>
            <Label htmlFor={id('minutos')} className="text-xs">
              Minutos
            </Label>
            <Input
              id={id('minutos')}
              type="number"
              {...register('minutos', { valueAsNumber: true })}
              disabled={isSubmitting}
            />
          </>
        )}
        {errors.minutos && (
          <span className="text-destructive text-xs">
            {errors.minutos.message}
          </span>
        )}
      </div>

      <div className="space-y-1">
        <Label htmlFor={id('ativo')} className="text-xs">
          Ativo
        </Label>
        <Controller
          control={control}
          name="ativo"
          render={({ field }) => (
            <Checkbox
              id={id('ativo')}
              className="mt-2 size-5"
              checked={field.value}
              onCheckedChange={(marcado) => field.onChange(marcado === true)}
              disabled={isSubmitting}
            />
          )}
        />
      </div>

      <Button
        type="submit"
        className="md:mt-5"
        disabled={!ehAdmin || isSubmitting || !isDirty}
      >
        {isSubmitting && <Loader2 className="animate-spin" />}
        Salvar
      </Button>
    </form>
  )
}

const Regras = () => {
  const { regras } = useAlertas()
  const { data = [], isLoading } = regras()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Regras</CardTitle>
        <CardDescription>
          Valem para todos os dispositivos. Alertas novos e resolvidos são
          enviados ao Telegram, se configurado na api.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <Loader2 className="size-5 animate-spin" />}
        {data.map((regra) => (
          <RegraForm key={regra.tipo} regra={regra} />
        ))}
      </CardContent>
    </Card>
  )
}

export { Regras }
