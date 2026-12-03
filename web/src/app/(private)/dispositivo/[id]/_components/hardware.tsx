import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { DetalheDispositivo } from '@/hooks/use-dispositivos'
import { formatarBytes, formatarTempoRelativo } from '@/lib/formatar'

type HardwareProps = {
  // o contrato não marca como nulo, mas vem null até o agente enviar o 1º inventário
  inventario: DetalheDispositivo['inventario'] | null
  atualizadoEm: DetalheDispositivo['inventarioEm']
}

type CampoProps = {
  rotulo: string
  valor: string
  detalhe?: string
}

const Campo = ({ rotulo, valor, detalhe }: CampoProps) => {
  return (
    <div>
      <p className="text-muted-foreground text-xs">{rotulo}</p>
      <p className="text-sm font-medium">{valor || '—'}</p>
      {detalhe && <p className="text-muted-foreground text-xs">{detalhe}</p>}
    </div>
  )
}

const Hardware = ({ inventario, atualizadoEm }: HardwareProps) => {
  if (!inventario) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Hardware</CardTitle>
          <CardDescription>
            O agente ainda não enviou o inventário. Agentes anteriores à versão
            0.2.0 precisam ser atualizados.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const { processador } = inventario
  const memorias = inventario.memorias ?? []
  const interfaces = inventario.interfaces ?? []
  const discos = inventario.discosFisicos ?? []
  const monitores = inventario.monitores ?? []

  const detalheProcessador = [
    processador.nucleos && `${processador.nucleos} núcleos`,
    processador.threads && `${processador.threads} threads`,
    processador.frequenciaMhz &&
      `${(processador.frequenciaMhz / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} GHz`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hardware</CardTitle>
        {atualizadoEm && (
          <CardDescription>
            Inventário atualizado {formatarTempoRelativo(atualizadoEm)}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Campo
            rotulo="Equipamento"
            valor={[inventario.fabricante, inventario.modelo]
              .filter(Boolean)
              .join(' ')}
          />
          <Campo rotulo="Nº de série" valor={inventario.numeroSerie} />
          <Campo rotulo="Placa-mãe" valor={inventario.placaMae} />
          <Campo rotulo="BIOS / firmware" valor={inventario.bios} />
          <Campo
            rotulo="Processador"
            valor={processador.modelo}
            detalhe={detalheProcessador}
          />
          <Campo
            rotulo="Memória"
            valor={formatarBytes(inventario.memoriaTotal)}
            detalhe={`${memorias.length} módulo(s)`}
          />
          <Campo rotulo="Vídeo" valor={(inventario.gpus ?? []).join(', ')} />
        </div>

        {memorias.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Memórias</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Slot</TableHead>
                  <TableHead>Tamanho</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Velocidade</TableHead>
                  <TableHead>Fabricante</TableHead>
                  <TableHead>Modelo</TableHead>
                  <TableHead>Nº de série</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {memorias.map((memoria) => (
                  <TableRow key={memoria.slot}>
                    <TableCell className="font-mono">{memoria.slot}</TableCell>
                    <TableCell>{formatarBytes(memoria.tamanho)}</TableCell>
                    <TableCell>{memoria.tipo || '—'}</TableCell>
                    <TableCell>
                      {memoria.velocidadeMts
                        ? `${memoria.velocidadeMts} MT/s`
                        : '—'}
                    </TableCell>
                    <TableCell>{memoria.fabricante || '—'}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {memoria.modelo || '—'}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {memoria.numeroSerie || '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {discos.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Discos físicos</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Modelo</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Interface</TableHead>
                  <TableHead>Tamanho</TableHead>
                  <TableHead>Nº de série</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {discos.map((disco) => (
                  <TableRow key={`${disco.modelo}-${disco.numeroSerie}`}>
                    <TableCell>{disco.modelo || '—'}</TableCell>
                    <TableCell>{disco.tipo || '—'}</TableCell>
                    <TableCell>{disco.interface || '—'}</TableCell>
                    <TableCell>{formatarBytes(disco.tamanho)}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {disco.numeroSerie || '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {monitores.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Monitores</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fabricante</TableHead>
                  <TableHead>Modelo</TableHead>
                  <TableHead>Resolução</TableHead>
                  <TableHead>Nº de série</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {monitores.map((monitor) => (
                  <TableRow key={`${monitor.modelo}-${monitor.numeroSerie}`}>
                    <TableCell>{monitor.fabricante || '—'}</TableCell>
                    <TableCell>{monitor.modelo || '—'}</TableCell>
                    <TableCell>{monitor.resolucao || '—'}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {monitor.numeroSerie || '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {interfaces.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Interfaces de rede</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Interface</TableHead>
                  <TableHead>MAC</TableHead>
                  <TableHead>Endereços</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {interfaces.map((item) => (
                  <TableRow key={item.nome}>
                    <TableCell className="font-mono">{item.nome}</TableCell>
                    <TableCell className="font-mono">{item.mac}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {(item.ips ?? []).join(', ')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export { Hardware }
