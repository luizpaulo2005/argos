import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import type { DetalheDispositivo } from '@/hooks/use-dispositivos'
import { formatarBytes, formatarPorcentagem } from '@/lib/formatar'

type DiscosProps = {
  discos: DetalheDispositivo['discos']
}

const Discos = ({ discos }: DiscosProps) => {
  const lista = discos ?? []

  return (
    <Card>
      <CardHeader>
        <CardTitle>Discos</CardTitle>
        <CardDescription>Última coleta</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {lista.length === 0 && (
          <p className="text-muted-foreground text-sm">
            Nenhum disco informado pelo agente.
          </p>
        )}
        {lista.map((disco) => {
          const uso = disco.total ? (disco.usado / disco.total) * 100 : 0

          return (
            <div key={disco.ponto} className="space-y-1">
              <div className="flex justify-between gap-2 text-sm">
                {/* ponto de montagem longo corta com reticências; o title mostra inteiro */}
                <span
                  className="min-w-0 truncate font-mono"
                  title={disco.ponto}
                >
                  {disco.ponto}
                </span>
                <span className="text-muted-foreground shrink-0">
                  {formatarBytes(disco.usado)} de {formatarBytes(disco.total)} (
                  {formatarPorcentagem(uso)})
                </span>
              </div>
              <Progress value={uso} />
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}

export { Discos }
