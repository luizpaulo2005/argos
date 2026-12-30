import {
  Column,
  LazyColumn,
  LinearWavyProgressIndicator,
  LoadingIndicator,
  PullToRefreshBox,
  Row,
  Text,
  useMaterialColors,
} from '@expo/ui/jetpack-compose'
import {
  background,
  clip,
  fillMaxSize,
  fillMaxWidth,
  paddingAll,
  Shapes,
  weight,
} from '@expo/ui/jetpack-compose/modifiers'

import { authClient } from '@/auth'
import { BarraTitulo } from '@/components/barra-titulo'
import { ComposeHost } from '@/components/compose-host'
import { SectionCard } from '@/components/section-card'
import { useRefresh } from '@/hooks/use-refresh'
import { brand } from '@/lib/brand'
import { formatarPorcentagem, formatarTempoRelativo } from '@/lib/formatar'

import { useHome } from './use-home'

const CardResumo = ({
  titulo,
  valor,
  fundo,
  texto,
}: {
  titulo: string
  valor: number | null
  fundo: string
  texto: string
}) => (
  <Column
    modifiers={[
      weight(1),
      clip(Shapes.RoundedCorner(28)),
      background(fundo),
      paddingAll(20),
    ]}
  >
    <Text
      color={texto}
      style={{ typography: 'displayMedium', fontWeight: '600' }}
    >
      {String(valor ?? '—')}
    </Text>
    <Text color={texto} style={{ typography: 'labelLarge' }}>
      {titulo}
    </Text>
  </Column>
)

const HomeScreen = () => {
  const colors = useMaterialColors({ seedColor: brand })
  const { data } = authClient.useSession()
  const { resumo, offline, maiorCpu, carregou, error, isLoading, refetch } =
    useHome()
  const { isRefreshing, refresh } = useRefresh(refetch)

  return (
    <ComposeHost style={{ flex: 1 }}>
      <Column modifiers={[fillMaxSize()]}>
        <BarraTitulo titulo={`Bem-vindo, ${data?.user.name || 'usuário'}`} />
        <PullToRefreshBox
          isRefreshing={isRefreshing}
          onRefresh={refresh}
          contentAlignment="topCenter"
          modifiers={[fillMaxWidth(), weight(1)]}
        >
          <LazyColumn
            modifiers={[fillMaxSize()]}
            verticalArrangement={{ spacedBy: 12 }}
            contentPadding={{ start: 16, top: 8, end: 16, bottom: 16 }}
          >
            {isLoading && <LoadingIndicator />}
            {error && <Text color={colors.error}>{error.message}</Text>}

            <Row
              horizontalArrangement={{ spacedBy: 12 }}
              modifiers={[fillMaxWidth()]}
            >
              <CardResumo
                titulo="Dispositivos"
                valor={resumo.total}
                fundo={colors.primaryContainer}
                texto={colors.onPrimaryContainer}
              />
              <CardResumo
                titulo="Online"
                valor={resumo.online}
                fundo={colors.secondaryContainer}
                texto={colors.onSecondaryContainer}
              />
            </Row>
            <Row
              horizontalArrangement={{ spacedBy: 12 }}
              modifiers={[fillMaxWidth()]}
            >
              <CardResumo
                titulo="Offline"
                valor={resumo.offline}
                fundo={colors.surfaceContainerHigh}
                texto={colors.onSurface}
              />
              <CardResumo
                titulo="Alertas ativos"
                valor={resumo.alertasAtivos}
                fundo={
                  resumo.alertasAtivos
                    ? colors.errorContainer
                    : colors.tertiaryContainer
                }
                texto={
                  resumo.alertasAtivos
                    ? colors.onErrorContainer
                    : colors.onTertiaryContainer
                }
              />
            </Row>

            {carregou && (
              <SectionCard title="Maior uso de CPU">
                {maiorCpu.length === 0 && (
                  <Text color={colors.onSurfaceVariant}>
                    Nenhum dispositivo online.
                  </Text>
                )}
                {maiorCpu.map((dispositivo) => (
                  <Column
                    key={dispositivo.id}
                    verticalArrangement={{ spacedBy: 8 }}
                    modifiers={[fillMaxWidth()]}
                  >
                    <Row modifiers={[fillMaxWidth()]}>
                      <Text
                        style={{ typography: 'bodyLarge' }}
                        modifiers={[weight(1)]}
                      >
                        {dispositivo.nome}
                      </Text>
                      <Text color={colors.onSurfaceVariant}>
                        {formatarPorcentagem(dispositivo.cpuUso)}
                      </Text>
                    </Row>
                    <LinearWavyProgressIndicator
                      progress={dispositivo.cpuUso / 100}
                      modifiers={[fillMaxWidth()]}
                    />
                  </Column>
                ))}
              </SectionCard>
            )}

            {carregou && (
              <SectionCard title="Offline">
                {offline.length === 0 && (
                  <Text color={colors.onSurfaceVariant}>
                    Todos os dispositivos estão online.
                  </Text>
                )}
                {offline.map((dispositivo) => (
                  <Row key={dispositivo.id} modifiers={[fillMaxWidth()]}>
                    <Text
                      style={{ typography: 'bodyLarge' }}
                      modifiers={[weight(1)]}
                    >
                      {dispositivo.nome}
                    </Text>
                    <Text color={colors.onSurfaceVariant}>
                      {formatarTempoRelativo(dispositivo.ultimoContato)}
                    </Text>
                  </Row>
                ))}
              </SectionCard>
            )}
          </LazyColumn>
        </PullToRefreshBox>
      </Column>
    </ComposeHost>
  )
}

export default HomeScreen
