import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import type { DetalheDispositivo } from '@/hooks/use-dispositivos'
import { formatarTemperatura } from '@/lib/formatar'

type TemperaturasProps = {
  temperaturas: DetalheDispositivo['temperaturas']
}

const tipos: Record<string, string> = {
  cpu: 'Processador',
  gpu: 'Vídeo',
  disco: 'Armazenamento',
  bateria: 'Bateria',
  outro: 'Outros',
}

// acima disso o componente já está quente para uso normal
const ALERTA_CELSIUS = 80

const Temperaturas = ({ temperaturas }: TemperaturasProps) => {
  const lista = temperaturas ?? []

  return (
    <Card>
      <CardHeader>
        <CardTitle>Temperaturas</CardTitle>
        <CardDescription>Última coleta (agente 1.1.0+)</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {lista.length === 0 && (
          <p className="text-muted-foreground text-sm">
            Nenhum sensor informado. No Windows, só a zona térmica da placa e
            placas NVIDIA costumam estar disponíveis.
          </p>
        )}
        {lista.map((sensor) => (
          <div key={sensor.nome} className="space-y-1">
            <div className="flex justify-between gap-2 text-sm">
              <span>
                {sensor.nome}
                <span className="text-muted-foreground ml-2 text-xs">
                  {tipos[sensor.tipo] ?? sensor.tipo}
                </span>
              </span>
              <span
                className={
                  sensor.valor >= ALERTA_CELSIUS
                    ? 'font-medium text-red-600'
                    : 'text-muted-foreground'
                }
              >
                {formatarTemperatura(sensor.valor)}
              </span>
            </div>
            {/* escala de 0 a 100 °C */}
            <Progress value={Math.min(sensor.valor, 100)} />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export { Temperaturas }
