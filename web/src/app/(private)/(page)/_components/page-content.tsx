'use client'

import { Bell, type LucideIcon, Monitor, Wifi, WifiOff } from 'lucide-react'
import Link from 'next/link'

import { LoadingState } from '@/components/loading-state'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { useAlertas } from '@/hooks/use-alertas'
import { useDispositivos } from '@/hooks/use-dispositivos'
import { formatarPorcentagem, formatarTempoRelativo } from '@/lib/formatar'

type ResumoProps = {
  titulo: string
  valor: number
  icone: LucideIcon
}

const Resumo = ({ titulo, valor, icone: Icone }: ResumoProps) => {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-sm font-medium">{titulo}</CardTitle>
        <Icone className="text-muted-foreground size-4" />
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-bold">{valor}</p>
      </CardContent>
    </Card>
  )
}

const PageContent = () => {
  const { list } = useDispositivos()
  const { data: dispositivos = [], error, isLoading } = list()
  const { list: listAlertas } = useAlertas()
  const { data: alertasAtivos = [] } = listAlertas(true)

  if (isLoading) {
    return <LoadingState message="Carregando resumo..." />
  }

  if (error) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold">Erro ao carregar resumo</h2>
          <p className="text-muted-foreground mt-2">{error.message}</p>
        </div>
      </div>
    )
  }

  const online = dispositivos.filter((dispositivo) => dispositivo.online)
  const offline = dispositivos.filter((dispositivo) => !dispositivo.online)
  const maiorCpu = [...online].sort((a, b) => b.cpuUso - a.cpuUso).slice(0, 5)

  return (
    <main className="p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Início</h1>
        <p className="text-muted-foreground">
          Resumo dos dispositivos monitorados.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Resumo
          titulo="Dispositivos"
          valor={dispositivos.length}
          icone={Monitor}
        />
        <Resumo titulo="Online" valor={online.length} icone={Wifi} />
        <Resumo titulo="Offline" valor={offline.length} icone={WifiOff} />
        <Resumo
          titulo="Alertas ativos"
          valor={alertasAtivos.length}
          icone={Bell}
        />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Maior uso de CPU</CardTitle>
            <CardDescription>
              Dispositivos online, última coleta
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {maiorCpu.length === 0 && (
              <p className="text-muted-foreground text-sm">
                Nenhum dispositivo online.
              </p>
            )}
            {maiorCpu.map((dispositivo) => (
              <div key={dispositivo.id} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <Link
                    href={`/dispositivo/${dispositivo.id}`}
                    className="font-medium hover:underline"
                  >
                    {dispositivo.nome}
                  </Link>
                  <span className="text-muted-foreground">
                    {formatarPorcentagem(dispositivo.cpuUso)}
                  </span>
                </div>
                <Progress value={dispositivo.cpuUso} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Offline</CardTitle>
            <CardDescription>
              Sem contato há mais de 90 segundos
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {offline.length === 0 && (
              <p className="text-muted-foreground text-sm">
                Todos os dispositivos estão online.
              </p>
            )}
            {offline.map((dispositivo) => (
              <div
                key={dispositivo.id}
                className="flex justify-between text-sm"
              >
                <Link
                  href={`/dispositivo/${dispositivo.id}`}
                  className="font-medium hover:underline"
                >
                  {dispositivo.nome}
                </Link>
                <span className="text-muted-foreground">
                  visto {formatarTempoRelativo(dispositivo.ultimoContato)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

export { PageContent }
