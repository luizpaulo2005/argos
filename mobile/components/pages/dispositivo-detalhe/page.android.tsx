import {
  Box,
  Column,
  LazyColumn,
  LinearProgressIndicator,
  LoadingIndicator,
  PullToRefreshBox,
  RNHostView,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Text,
  useMaterialColors,
} from '@expo/ui/jetpack-compose'
import {
  fillMaxSize,
  fillMaxWidth,
  paddingAll,
} from '@expo/ui/jetpack-compose/modifiers'
import { Stack } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ComposeHost } from '@/components/compose-host'
import { GraficoMetrica } from '@/components/grafico-metrica'
import { SectionCard } from '@/components/section-card'

import { Comandos } from './comandos.android'
import {
  descreverBateria,
  descreverHardware,
  type Linha,
  medirDiscos,
  medirTemperaturas,
  type Medidor,
  periodos,
  resumir,
  useDispositivoDetalhe,
} from './use-dispositivo-detalhe'

const LinhaInfo = ({ label, value }: Linha) => {
  const colors = useMaterialColors()

  return (
    <Column verticalArrangement={{ spacedBy: 2 }}>
      <Text
        style={{ typography: 'labelMedium' }}
        color={colors.onSurfaceVariant}
      >
        {label}
      </Text>
      <Text style={{ typography: 'bodyLarge' }}>{value}</Text>
    </Column>
  )
}

const LinhaMedidor = ({ nome, valor, progresso }: Medidor) => {
  const colors = useMaterialColors()

  return (
    <Column
      modifiers={[fillMaxWidth()]}
      verticalArrangement={{ spacedBy: 6 }}
    >
      <Text style={{ typography: 'bodyLarge' }}>{nome}</Text>
      <LinearProgressIndicator
        progress={progresso}
        modifiers={[fillMaxWidth()]}
      />
      <Text style={{ typography: 'bodyMedium' }} color={colors.onSurfaceVariant}>
        {valor}
      </Text>
    </Column>
  )
}

const Vazio = ({ children }: { children: string }) => {
  const colors = useMaterialColors()

  return <Text color={colors.onSurfaceVariant}>{children}</Text>
}

const DispositivoDetalheScreen = () => {
  const insets = useSafeAreaInsets()
  const {
    dispositivo,
    isLoading,
    mensagemErro,
    isRefreshing,
    refresh,
    periodo,
    setPeriodo,
    graficos,
    eixo,
  } = useDispositivoDetalhe()

  if (!dispositivo) {
    return (
      <ComposeHost style={{ flex: 1 }}>
        <PullToRefreshBox
          isRefreshing={isRefreshing}
          onRefresh={refresh}
          contentAlignment="topCenter"
          modifiers={[fillMaxSize()]}
        >
          <LazyColumn modifiers={[fillMaxSize()]}>
            <Box
              contentAlignment="center"
              modifiers={[fillMaxWidth(), paddingAll(16)]}
            >
              {isLoading ? <LoadingIndicator /> : <Text>{mensagemErro}</Text>}
            </Box>
          </LazyColumn>
        </PullToRefreshBox>
      </ComposeHost>
    )
  }

  const discos = medirDiscos(dispositivo)
  const temperaturas = medirTemperaturas(dispositivo)
  const bateria = descreverBateria(dispositivo)

  return (
    <>
      <Stack.Screen options={{ title: dispositivo.nome }} />
      <ComposeHost style={{ flex: 1 }}>
        <PullToRefreshBox
          isRefreshing={isRefreshing}
          onRefresh={refresh}
          contentAlignment="topCenter"
          modifiers={[fillMaxSize()]}
        >
          <LazyColumn
            modifiers={[fillMaxSize()]}
            verticalArrangement={{ spacedBy: 12 }}
            // tela empilhada (sem barra de abas): o fim da lista desconta a
            // barra de navegação do Android
            contentPadding={{
              start: 16,
              top: 12,
              end: 16,
              bottom: 16 + insets.bottom,
            }}
          >
            <SectionCard title="Resumo">
              {resumir(dispositivo).map((linha) => (
                <LinhaInfo key={linha.label} {...linha} />
              ))}
            </SectionCard>

            <Comandos dispositivo={dispositivo} />

            <SingleChoiceSegmentedButtonRow modifiers={[fillMaxWidth()]}>
              {periodos.map((item) => (
                <SegmentedButton
                  key={item}
                  selected={item === periodo}
                  onClick={() => setPeriodo(item)}
                >
                  <SegmentedButton.Label>
                    <Text>{item}</Text>
                  </SegmentedButton.Label>
                </SegmentedButton>
              ))}
            </SingleChoiceSegmentedButtonRow>

            {graficos.map((grafico) => (
              <SectionCard key={grafico.titulo}>
                <RNHostView matchContents={{ vertical: true }}>
                  <GraficoMetrica {...grafico} {...eixo} />
                </RNHostView>
              </SectionCard>
            ))}

            <SectionCard title="Discos">
              {discos.length === 0 && (
                <Vazio>Nenhum disco informado pelo agente.</Vazio>
              )}
              {discos.map((disco) => (
                <LinhaMedidor key={disco.nome} {...disco} />
              ))}
            </SectionCard>

            <SectionCard title="Temperaturas">
              {temperaturas.length === 0 && (
                <Vazio>Nenhum sensor informado.</Vazio>
              )}
              {temperaturas.map((sensor, i) => (
                <LinhaMedidor key={`${sensor.nome}-${i}`} {...sensor} />
              ))}
            </SectionCard>

            {bateria && (
              <SectionCard title="Bateria">
                <LinhaMedidor {...bateria.medidor} />
                {bateria.linhas.map((linha) => (
                  <LinhaInfo key={linha.label} {...linha} />
                ))}
              </SectionCard>
            )}

            {descreverHardware(dispositivo).map(({ titulo, linhas }) => (
              <SectionCard key={titulo} title={titulo}>
                {linhas.map((linha, i) => (
                  <LinhaInfo key={`${linha.label}-${i}`} {...linha} />
                ))}
              </SectionCard>
            ))}
          </LazyColumn>
        </PullToRefreshBox>
      </ComposeHost>
    </>
  )
}

export default DispositivoDetalheScreen
