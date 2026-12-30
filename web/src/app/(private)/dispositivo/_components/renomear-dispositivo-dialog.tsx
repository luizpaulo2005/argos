'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useDispositivos } from '@/hooks/use-dispositivos'

const renomearSchema = z.object({
  nome: z
    .string()
    .trim()
    .nonempty({ error: 'Nome é obrigatório' })
    .max(100, { error: 'Nome deve ter no máximo 100 caracteres' }),
})

type RenomearFormData = z.infer<typeof renomearSchema>

type RenomearDispositivoDialogProps = {
  dispositivo: { id: string; nome: string; hostname: string } | null
  onOpenChange: (open: boolean) => void
}

const RenomearDispositivoDialog = ({
  dispositivo,
  onOpenChange,
}: RenomearDispositivoDialogProps) => {
  const { rename } = useDispositivos()
  const {
    handleSubmit,
    formState: { errors, isSubmitting },
    register,
  } = useForm<RenomearFormData>({
    resolver: zodResolver(renomearSchema),
    values: { nome: dispositivo?.nome ?? '' },
  })

  const handleRename = async ({ nome }: RenomearFormData) => {
    if (!dispositivo) return
    try {
      await rename.mutateAsync({ id: dispositivo.id, nome })
      onOpenChange(false)
    } catch {
      // o erro já vira toast no hook; o diálogo fica aberto para corrigir
    }
  }

  return (
    <Dialog open={!!dispositivo} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col">
        <form
          onSubmit={handleSubmit(handleRename)}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <DialogHeader>
            <DialogTitle>Renomear dispositivo</DialogTitle>
            <DialogDescription>
              Um nome fácil de reconhecer, como &quot;PC do João&quot;. O
              hostname ({dispositivo?.hostname}) continua visível.
            </DialogDescription>
          </DialogHeader>

          <div className="-mx-1 min-h-0 flex-1 space-y-2 overflow-y-auto px-1">
            <Label htmlFor="nome">Nome</Label>
            <Input
              id="nome"
              placeholder="Ex: PC do João"
              {...register('nome')}
              disabled={isSubmitting}
              autoFocus
            />
            {errors.nome && (
              <span className="text-destructive text-sm">
                {errors.nome.message}
              </span>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export { RenomearDispositivoDialog }
