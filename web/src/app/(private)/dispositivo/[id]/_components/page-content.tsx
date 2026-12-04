'use client'

import { ArrowLeft, Pencil } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'

import { LoadingState } from '@/components/loading-state'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { type Periodo, useDispositivos } from '@/hooks/use-dispositivos'
import { usePermissao } from '@/hooks/use-permissao'
import {
  formatarBytes,
  formatarDuracao,
  formatarPorcentagem,
  formatarTemperatura,
  formatarTempoRelativo,
} from '@/lib/formatar'

import {
  DispositivoPessoalBadge,
  DispositivoStatusBadge,
} from '../../_components/dispositivo-badges'
import { RenomearDispositivoDialog } from '../../_components/renomear-dispositivo-dialog'
import { Bateria } from './bateria'
import { Comandos } from './comandos'
import { Discos } from './discos'
import { GraficoMetrica } from './grafico-metrica'
import { Hardware } from './hardware'
import { Temperaturas } from './temperaturas'

const periodos: { valor: Periodo; rotulo: string }[] = [
  { valor: '1h', rotulo: '1 hora' },
  { valor: '6h', rotulo: '6 horas' },
  { valor: '24h', rotulo: '24 horas' },
  { valor: '7d', rotulo: '7 dias' },
  { valor: '30d', rotulo: '30 dias' },
]

type InfoProps = {
  titulo: string
  valor: string
  detalhe?: string
}

const Info = ({ titulo, valor, detalhe }: InfoProps) => {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{titulo}</CardDescription>
        <CardTitle className="text-2xl">{valor}</CardTitle>
      </CardHeader>
      {detalhe && (
        <CardContent className="text-muted-foreground text-sm">
          {detalhe}
        </CardContent>
      )}
    </Card>
  )
}

const PageContent = () => {
  const { id } = useParams<{ id: string }>()
  const [periodo, setPeriodo] = useState<Periodo>('1h')
  const [renomearOpen, setRenomearOpen] = useState(false)
  const { ehAdmin } = usePermissao()

  const { get, metricas } = useDispositivos()
  const { data: dispositivo, error, isLoading } = get(id)
  const { data: serie = [] } = metricas(id, periodo)

  if (isLoading) {
    return <LoadingState message="Carregando dispositivo..." />
  }

  if (error || !dispositivo) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold">Erro ao carregar dispositivo</h2>
          <p className="text-muted-foreground mt-2">{error?.message}</p>
        </div>
      </div>
    )
  }

  const usoMemoria = dispositivo.memoriaTotal
    ? (dispositivo.memoriaUsada / dispositivo.memoriaTotal) * 100
    : 0

  // memória em % (o total muda pouco) e rede em Mbit/s (unidade de link)
  const pontos = serie.map((metrica) => ({
    momento: metrica.momento,
    cpu: metrica.cpuUso,
    memoria: metrica.memoriaTotal
      ? (metrica.memoriaUsada / metrica.memoriaTotal) * 100
      : 0,
    recebido: (metrica.redeRecebidosBps * 8) / 1_000_000,
    enviado: (metrica.redeEnviadosBps * 8) / 1_000_000,
    // 0 = sem sensor naquele intervalo
    temperatura: metrica.temperaturaCpu || null,
    // -1 = sem bateria naquele intervalo (0% é carga válida)
    bateria: metrica.bateriaCarga >= 0 ? metrica.bateriaCarga : null,
  }))
  const periodoLongo = periodo === '7d' || periodo === '30d'
  const temSensor = pontos.some((ponto) => ponto.temperatura !== null)
  const temBateria = pontos.some((ponto) => ponto.bateria !== null)

  return (
    <main className="space-y-4 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/dispositivo"
            className="text-muted-foreground mb-2 flex items-center gap-1 text-sm hover:underline"
          >
            <ArrowLeft className="size-4" />
            Dispositivos
          </Link>
          <h1 className="flex items-center gap-3 text-3xl font-bold">
            {dispositivo.nome}
            {ehAdmin && (
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setRenomearOpen(true)}
                aria-label="Renomear dispositivo"
              >
                <Pencil className="size-4" />
              </Button>
            )}
            <DispositivoStatusBadge online={dispositivo.online} />
            {dispositivo.pessoal && <DispositivoPessoalBadge />}
          </h1>
          <p className="text-muted-foreground">
            {dispositivo.nome !== dispositivo.hostname && (
              <span className="font-mono">{dispositivo.hostname} · </span>
            )}
            {dispositivo.plataforma} {dispositivo.versaoSistema} ·{' '}
            {dispositivo.ip || 'sem IP'} · visto{' '}
            {formatarTempoRelativo(dispositivo.ultimoContato)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ehAdmin && <Comandos dispositivo={dispositivo} />}
          <ToggleGroup
            type="single"
            variant="outline"
            value={periodo}
            onValueChange={(valor) => valor && setPeriodo(valor as Periodo)}
          >
            {periodos.map((item) => (
              <ToggleGroupItem
                key={item.valor}
                value={item.valor}
                aria-label={item.rotulo}
                className="px-3"
              >
                {item.valor}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <Info titulo="CPU" valor={formatarPorcentagem(dispositivo.cpuUso)} />
        <Info
          titulo="Memória"
          valor={formatarPorcentagem(usoMemoria)}
          detalhe={`${formatarBytes(dispositivo.memoriaUsada)} de ${formatarBytes(dispositivo.memoriaTotal)}`}
        />
        <Info
          titulo="Temperatura CPU"
          valor={formatarTemperatura(dispositivo.temperaturaCpu)}
        />
        <Info titulo="Ligado há" valor={formatarDuracao(dispositivo.uptime)} />
        <Info
          titulo="Agente"
          valor={`v${dispositivo.versaoAgente}`}
          detalhe={`${dispositivo.kernel} · ${dispositivo.arquitetura}`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GraficoMetrica
          titulo="CPU"
          unidade="Uso em %"
          dados={pontos}
          periodoLongo={periodoLongo}
          dominio={[0, 100]}
          series={[{ chave: 'cpu', rotulo: 'CPU', cor: 'var(--chart-1)' }]}
        />
        <GraficoMetrica
          titulo="Memória"
          unidade="Uso em %"
          dados={pontos}
          periodoLongo={periodoLongo}
          dominio={[0, 100]}
          series={[
            { chave: 'memoria', rotulo: 'Memória', cor: 'var(--chart-2)' },
          ]}
        />
        <GraficoMetrica
          titulo="Rede"
          unidade="Mbit/s"
          dados={pontos}
          periodoLongo={periodoLongo}
          series={[
            { chave: 'recebido', rotulo: 'Recebido', cor: 'var(--chart-3)' },
            { chave: 'enviado', rotulo: 'Enviado', cor: 'var(--chart-4)' },
          ]}
        />
        {temSensor && (
          <GraficoMetrica
            titulo="Temperatura"
            unidade="CPU em °C"
            dados={pontos}
            periodoLongo={periodoLongo}
            series={[
              {
                chave: 'temperatura',
                rotulo: 'CPU',
                cor: 'var(--chart-5)',
              },
            ]}
          />
        )}
        {temBateria && (
          <GraficoMetrica
            titulo="Bateria"
            unidade="Carga em %"
            dados={pontos}
            periodoLongo={periodoLongo}
            dominio={[0, 100]}
            series={[
              { chave: 'bateria', rotulo: 'Carga', cor: 'var(--chart-2)' },
            ]}
          />
        )}
        <Discos discos={dispositivo.discos} />
        <Temperaturas temperaturas={dispositivo.temperaturas} />
        {/* só aparece em dispositivo com bateria (notebooks) */}
        {dispositivo.bateria && (
          <Bateria
            bateria={dispositivo.bateria}
            saude={dispositivo.inventario?.bateria}
          />
        )}
      </div>

      <Hardware
        inventario={dispositivo.inventario}
        atualizadoEm={dispositivo.inventarioEm}
      />

      <RenomearDispositivoDialog
        dispositivo={renomearOpen ? dispositivo : null}
        onOpenChange={setRenomearOpen}
      />
    </main>
  )
}

export { PageContent }
