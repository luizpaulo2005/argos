'use client'

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'

type Serie = {
  chave: string
  rotulo: string
  cor: string
}

type GraficoMetricaProps = {
  titulo: string
  unidade: string
  // null = sem leitura naquele ponto (o gráfico deixa o buraco)
  dados: Record<string, string | number | null>[]
  series: Serie[]
  periodoLongo: boolean
  dominio?: [number, number]
}

const formatoHora = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
})

const formatoDiaHora = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

const GraficoMetrica = ({
  titulo,
  unidade,
  dados,
  series,
  periodoLongo,
  dominio,
}: GraficoMetricaProps) => {
  const config: ChartConfig = Object.fromEntries(
    series.map((serie) => [
      serie.chave,
      { label: serie.rotulo, color: serie.cor },
    ]),
  )

  // períodos de dias mostram a data no eixo; até 24h só a hora
  const formatarEixo = (valor: string) =>
    (periodoLongo ? formatoDiaHora : formatoHora).format(new Date(valor))

  return (
    <Card>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        <CardDescription>{unidade}</CardDescription>
      </CardHeader>
      <CardContent>
        {dados.length === 0 ? (
          <p className="text-muted-foreground flex h-56 items-center justify-center text-sm">
            Sem coletas no período.
          </p>
        ) : (
          <ChartContainer config={config} className="h-56 w-full">
            <AreaChart data={dados} margin={{ left: 0, right: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="momento"
                tickLine={false}
                axisLine={false}
                minTickGap={32}
                tickFormatter={formatarEixo}
              />
              <YAxis
                width={40}
                tickLine={false}
                axisLine={false}
                domain={dominio ?? [0, 'auto']}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(valor) =>
                      formatoDiaHora.format(new Date(String(valor)))}
                  />
                }
              />
              {series.map((serie) => (
                <Area
                  key={serie.chave}
                  dataKey={serie.chave}
                  type="monotone"
                  stroke={`var(--color-${serie.chave})`}
                  fill={`var(--color-${serie.chave})`}
                  fillOpacity={0.2}
                  isAnimationActive={false}
                />
              ))}
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

export { GraficoMetrica }
