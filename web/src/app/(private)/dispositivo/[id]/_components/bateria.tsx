import { BatteryCharging, BatteryFull, BatteryLow, Plug } from 'lucide-react'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import type { DetalheDispositivo } from '@/hooks/use-dispositivos'
import { formatarPorcentagem } from '@/lib/formatar'

type BateriaProps = {
  bateria: NonNullable<DetalheDispositivo['bateria']>
  saude?: NonNullable<DetalheDispositivo['inventario']>['bateria'] | null
}

const situacao = (bateria: BateriaProps['bateria']) => {
  if (bateria.carregando) return { texto: 'Carregando', icone: BatteryCharging }
  if (bateria.naTomada) return { texto: 'Na tomada', icone: Plug }
  return {
    texto: 'Na bateria',
    icone: bateria.carga <= 20 ? BatteryLow : BatteryFull,
  }
}

const Bateria = ({ bateria, saude }: BateriaProps) => {
  const { texto, icone: Icone } = situacao(bateria)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bateria</CardTitle>
        <CardDescription>Última coleta</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2">
              <Icone className="size-4" />
              {texto}
            </span>
            <span className="text-2xl font-semibold">
              {formatarPorcentagem(bateria.carga)}
            </span>
          </div>
          <Progress value={bateria.carga} />
        </div>

        {saude ? (
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground text-xs">Saúde</p>
              <p className="font-medium">{formatarPorcentagem(saude.saude)}</p>
              <p className="text-muted-foreground text-xs">
                da capacidade original
              </p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Ciclos de carga</p>
              <p className="font-medium">{saude.ciclos || '—'}</p>
            </div>
          </div>
        ) : (
          <p className="text-muted-foreground text-xs">
            Saúde e ciclos aparecem no próximo inventário (até 6h).
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export { Bateria }
